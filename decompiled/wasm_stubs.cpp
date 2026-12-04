#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <emscripten.h>
#include <sys/sysinfo.h>

/* WebAudio-backed FMOD Ex shim + minimal libcurl link stubs for single-threaded browser builds */
#include <curl/curl.h>
#include <fmod.hpp>

extern "C" {

CURLcode curl_global_init(long) { return CURLE_OK; }
CURL* curl_easy_init(void) { return reinterpret_cast<CURL*>(1); }
void curl_easy_cleanup(CURL*) {}
void curl_easy_reset(CURL*) {}
CURLcode curl_easy_setopt(CURL*, CURLoption, ...) { return CURLE_OK; }
CURLcode curl_easy_perform(CURL*) { return CURLE_UNSUPPORTED_PROTOCOL; }
CURLcode curl_easy_getinfo(CURL*, CURLINFO, ...) { return CURLE_UNSUPPORTED_PROTOCOL; }
const char* curl_easy_strerror(CURLcode) { return "http disabled in wasm build"; }
CURLHcode curl_easy_header(CURL*, const char*, size_t, unsigned int, int, struct curl_header** hout)
{
	if (hout) *hout = nullptr;
	return CURLHE_MISSING;
}
struct curl_slist* curl_slist_append(struct curl_slist* list, const char*) { return list; }
void curl_slist_free_all(struct curl_slist*) {}
void curl_free(void* p) { std::free(p); }
CURLU* curl_url(void) { return nullptr; }
void curl_url_cleanup(CURLU*) {}
CURLUcode curl_url_set(CURLU*, CURLUPart, const char*, unsigned int) { return CURLUE_BAD_HANDLE; }
CURLUcode curl_url_get(const CURLU*, CURLUPart, char**, unsigned int) { return CURLUE_BAD_HANDLE; }

int sysinfo(struct sysinfo* info)
{
	if (info) {
		std::memset(info, 0, sizeof(*info));
		info->totalram = 512UL * 1024UL * 1024UL;
		info->mem_unit = 1;
	}
	return 0;
}

} /* extern "C" */

EM_JS(void, wasm_audio_init, (), {
	if (globalThis.__openrbxAudio) return;
	var hasWebAudio = (typeof window !== "undefined") && !!(window.AudioContext || window.webkitAudioContext);
	var A = {
		headless: !hasWebAudio,
		ctx: null,
		masterGain: null,
		masterVol: 0.8,
		nextSoundId: 1,
		nextChanId: 1,
		sounds: new Map(),
		chans: new Map(),
		activeVoices: 0,
		maxVoices: 48,
		distFactor: 10.0,
		rolloff: 1.0,
		lx: 0, ly: 0, lz: 0,
		rx: 1, ry: 0, rz: 0
	};

	A.ensureCtx = function () {
		if (A.headless) return null;
		if (!A.ctx) {
			var Ctor = window.AudioContext || window.webkitAudioContext;
			try {
				A.ctx = new Ctor();
				A.masterGain = A.ctx.createGain();
				A.masterGain.gain.value = A.masterVol;
				A.masterGain.connect(A.ctx.destination);
			} catch (e) {
				A.headless = true;
				return null;
			}
		}
		if (A.ctx && A.ctx.state === "suspended") {
			try { A.ctx.resume(); } catch (e) {}
		}
		return A.ctx;
	};

	A.makeAudioBuffer = function (ctx, chans, sampleRate) {
		var numCh = chans.length;
		var frames = chans[0].length;
		if (!frames) return null;
		var sr = sampleRate;
		var srcChans = chans;
		if (sr < 8000) {
			var factor = Math.ceil(8000 / Math.max(1, sr));
			var upFrames = frames * factor;
			var up = new Array(numCh);
			for (var c = 0; c < numCh; c++) {
				var dst = new Float32Array(upFrames);
				var src = chans[c];
				for (var i = 0; i < upFrames; i++) dst[i] = src[Math.min(frames - 1, (i / factor) | 0)];
				up[c] = dst;
			}
			sr = sr * factor;
			srcChans = up;
			frames = upFrames;
		}
		try {
			var buf = ctx.createBuffer(numCh, frames, sr);
			for (var k = 0; k < numCh; k++) buf.getChannelData(k).set(srcChans[k]);
			return buf;
		} catch (e) {
			var targetSr = ctx.sampleRate || 44100;
			var outFrames = Math.max(1, Math.round(frames * targetSr / sr));
			var fb = ctx.createBuffer(numCh, outFrames, targetSr);
			for (var ch = 0; ch < numCh; ch++) {
				var out = fb.getChannelData(ch);
				var inp = srcChans[ch];
				var ratio = (frames - 1) / Math.max(1, outFrames - 1);
				for (var j = 0; j < outFrames; j++) {
					var pos = j * ratio;
					var idx = pos | 0;
					var frac = pos - idx;
					var s0 = inp[idx] || 0;
					var s1 = inp[Math.min(frames - 1, idx + 1)] || s0;
					out[j] = s0 + (s1 - s0) * frac;
				}
			}
			return fb;
		}
	};

	A.decodeWavSync = function (ctx, bytes) {
		if (bytes.length < 44) return null;
		if (bytes[0] !== 82 || bytes[1] !== 73 || bytes[2] !== 70 || bytes[3] !== 70) return null;
		if (bytes[8] !== 87 || bytes[9] !== 65 || bytes[10] !== 86 || bytes[11] !== 69) return null;
		var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		var pos = 12;
		var fmtTag = 0, numCh = 0, sampleRate = 0, blockAlign = 0, bits = 0;
		var fmtOffset = 0, fmtSize = 0, dataOffset = 0, dataSize = 0;
		while (pos + 8 <= bytes.length) {
			var c0 = bytes[pos], c1 = bytes[pos + 1], c2 = bytes[pos + 2], c3 = bytes[pos + 3];
			var csz = dv.getUint32(pos + 4, true);
			var body = pos + 8;
			if (c0 === 102 && c1 === 109 && c2 === 116 && c3 === 32 && csz >= 16 && body + csz <= bytes.length) {
				fmtTag = dv.getUint16(body, true);
				numCh = dv.getUint16(body + 2, true);
				sampleRate = dv.getUint32(body + 4, true);
				blockAlign = dv.getUint16(body + 12, true);
				bits = dv.getUint16(body + 14, true);
				fmtOffset = body;
				fmtSize = csz;
			} else if (c0 === 100 && c1 === 97 && c2 === 116 && c3 === 97) {
				dataOffset = body;
				dataSize = Math.min(csz, bytes.length - body);
				break;
			}
			pos = body + csz + (csz & 1);
		}
		if (!dataOffset || !dataSize || numCh < 1 || numCh > 2 || sampleRate < 1000) return null;

		if (fmtTag === 1 && (bits === 8 || bits === 16 || bits === 24 || bits === 32)) {
			var bytesPerSample = bits >> 3;
			var step = blockAlign >= numCh * bytesPerSample ? blockAlign : (numCh * bytesPerSample);
			var frames = (dataSize / step) | 0;
			if (frames <= 0) return null;
			var chans = [];
			for (var c = 0; c < numCh; c++) chans.push(new Float32Array(frames));
			for (var f = 0; f < frames; f++) {
				var base = dataOffset + f * step;
				for (var ch = 0; ch < numCh; ch++) {
					var p = base + ch * bytesPerSample;
					var v = 0;
					if (bits === 8) v = (bytes[p] - 128) / 128.0;
					else if (bits === 16) v = dv.getInt16(p, true) / 32768.0;
					else if (bits === 24) {
						var iv = bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16);
						if (iv & 0x800000) iv |= ~0xffffff;
						v = iv / 8388608.0;
					} else v = dv.getInt32(p, true) / 2147483648.0;
					chans[ch][f] = v;
				}
			}
			return A.makeAudioBuffer(ctx, chans, sampleRate);
		}

		if (fmtTag === 3 && bits === 32) {
			var fstep = numCh * 4;
			var fframes = (dataSize / fstep) | 0;
			if (fframes <= 0) return null;
			var fchans = [];
			for (var fc = 0; fc < numCh; fc++) fchans.push(new Float32Array(fframes));
			for (var ff = 0; ff < fframes; ff++) {
				var fbase = dataOffset + ff * fstep;
				for (var fch = 0; fch < numCh; fch++) fchans[fch][ff] = dv.getFloat32(fbase + fch * 4, true);
			}
			return A.makeAudioBuffer(ctx, fchans, sampleRate);
		}

		/* Microsoft 4-bit ADPCM (fmtTag === 2, e.g. Rubber band sling shot.wav) */
		if (fmtTag === 2 && bits === 4 && blockAlign > 7 * numCh) {
			var adapt = [230, 230, 230, 230, 307, 409, 512, 614, 768, 614, 512, 409, 307, 230, 230, 230];
			var coef1 = [256, 512, 0, 192, 240, 460, 392];
			var coef2 = [0, -256, 0, 64, 0, -208, -232];
			var samplesPerBlock = (((blockAlign - 7 * numCh) * 2) / numCh + 2) | 0;
			if (fmtSize >= 22) {
				samplesPerBlock = dv.getUint16(fmtOffset + 18, true) || samplesPerBlock;
				var numCoef = dv.getUint16(fmtOffset + 20, true);
				if (numCoef > 0 && fmtSize >= 22 + numCoef * 4) {
					coef1 = []; coef2 = [];
					for (var ci = 0; ci < numCoef; ci++) {
						coef1.push(dv.getInt16(fmtOffset + 22 + ci * 4, true));
						coef2.push(dv.getInt16(fmtOffset + 24 + ci * 4, true));
					}
				}
			}
			var numBlocks = Math.ceil(dataSize / blockAlign);
			var maxOut = numBlocks * samplesPerBlock;
			var achans = [];
			for (var ac = 0; ac < numCh; ac++) achans.push(new Float32Array(maxOut));
			var outPos = 0;
			var pred = [0, 0], delta = [16, 16], s1 = [0, 0], s2 = [0, 0];
			for (var b = 0; b < dataSize; b += blockAlign) {
				var bpos = dataOffset + b;
				var bend = Math.min(dataOffset + dataSize, bpos + blockAlign);
				if (bend - bpos < 7 * numCh) break;
				for (var cIdx = 0; cIdx < numCh; cIdx++) pred[cIdx] = Math.min(coef1.length - 1, bytes[bpos++]);
				for (var dIdx = 0; dIdx < numCh; dIdx++) { delta[dIdx] = dv.getInt16(bpos, true); bpos += 2; }
				for (var s1Idx = 0; s1Idx < numCh; s1Idx++) { s1[s1Idx] = dv.getInt16(bpos, true); bpos += 2; }
				for (var s2Idx = 0; s2Idx < numCh; s2Idx++) { s2[s2Idx] = dv.getInt16(bpos, true); bpos += 2; }
				var blockSamples = 0;
				if (outPos < maxOut) {
					for (var k0 = 0; k0 < numCh; k0++) achans[k0][outPos] = s2[k0] / 32768.0;
					outPos++; blockSamples++;
				}
				if (outPos < maxOut && blockSamples < samplesPerBlock) {
					for (var k1 = 0; k1 < numCh; k1++) achans[k1][outPos] = s1[k1] / 32768.0;
					outPos++; blockSamples++;
				}
				var chTurn = 0;
				while (bpos < bend && blockSamples < samplesPerBlock) {
					var byteVal = bytes[bpos++];
					for (var nibIdx = 0; nibIdx < 2; nibIdx++) {
						var unib = nibIdx === 0 ? ((byteVal >> 4) & 0x0f) : (byteVal & 0x0f);
						var snib = unib >= 8 ? unib - 16 : unib;
						var pIdx = pred[chTurn];
						var est = ((s1[chTurn] * coef1[pIdx] + s2[chTurn] * coef2[pIdx]) >> 8) + snib * delta[chTurn];
						if (est > 32767) est = 32767;
						else if (est < -32768) est = -32768;
						s2[chTurn] = s1[chTurn];
						s1[chTurn] = est;
						var nd = (delta[chTurn] * adapt[unib]) >> 8;
						delta[chTurn] = nd < 16 ? 16 : nd;
						achans[chTurn][outPos] = est / 32768.0;
						chTurn++;
						if (chTurn >= numCh) {
							chTurn = 0;
							outPos++;
							blockSamples++;
							if (blockSamples >= samplesPerBlock || outPos >= maxOut) break;
						}
					}
				}
			}
			if (outPos <= 0) return null;
			for (var tr = 0; tr < numCh; tr++) achans[tr] = achans[tr].subarray(0, outPos);
			return A.makeAudioBuffer(ctx, achans, sampleRate);
		}
		return null;
	};

	A.applyChanGainPan = function (ch) {
		if (!ch || !ch.gain) return;
		var atten = 1.0;
		var pan = 0.0;
		if (ch.is3d && ch.has3d) {
			var dx = ch.x - A.lx, dy = ch.y - A.ly, dz = ch.z - A.lz;
			var dist = Math.hypot(dx, dy, dz);
			var minD = Math.max(0.5, A.distFactor);
			if (dist > 10000) {
				atten = 0.0;
			} else if (dist > minD) {
				atten = minD / (minD + A.rolloff * (dist - minD));
			}
			if (dist > 0.001) {
				var dotR = (dx * A.rx + dy * A.ry + dz * A.rz) / dist;
				pan = Math.max(-1, Math.min(1, dotR * 0.85));
			}
		}
		ch.gain.gain.value = Math.max(0, Math.min(1.5, ch.volume * atten));
		if (ch.pan) ch.pan.pan.value = pan;
	};

	A.stopSourceNode = function (ch) {
		if (ch && ch.src) {
			var old = ch.src;
			ch.src = null;
			old.onended = null;
			try { old.stop(0); } catch (e) {}
			try { old.disconnect(); } catch (e) {}
			if (A.activeVoices > 0) A.activeVoices--;
		}
	};

	A.startChannelPlayback = function (ch) {
		if (!ch || !ch.active || ch.paused || ch.src) return;
		var snd = A.sounds.get(ch.soundId);
		if (!snd) { ch.ended = true; return; }
		if (A.headless) return;
		var ctx = A.ensureCtx();
		if (!ctx) return;
		if (!snd.buffer) {
			if (!snd.decoding && snd.rawBytes) A.decodeAsync(snd);
			return;
		}
		if (!ch.loop && A.activeVoices >= A.maxVoices) {
			ch.ended = true;
			return;
		}
		if (!ch.gain) {
			ch.gain = ctx.createGain();
			if (ch.is3d && typeof ctx.createStereoPanner === "function") {
				ch.pan = ctx.createStereoPanner();
				ch.gain.connect(ch.pan);
				ch.pan.connect(A.masterGain);
			} else {
				ch.gain.connect(A.masterGain);
			}
		}
		A.applyChanGainPan(ch);
		var src = ctx.createBufferSource();
		src.buffer = snd.buffer;
		src.loop = !!ch.loop;
		src.connect(ch.gain);
		var dur = snd.buffer.duration || 0;
		var startOff = (dur > 0 && ch.offset > 0) ? (ch.loop ? (ch.offset % dur) : Math.min(dur, ch.offset)) : 0;
		ch.src = src;
		ch.startedAt = ctx.currentTime - startOff;
		A.activeVoices++;
		src.onended = function () {
			if (ch.src === src) {
				ch.src = null;
				if (A.activeVoices > 0) A.activeVoices--;
				if (!ch.paused && !ch.loop) {
					ch.ended = true;
				}
			}
		};
		try {
			src.start(0, startOff);
		} catch (e) {
			ch.src = null;
			if (A.activeVoices > 0) A.activeVoices--;
			ch.ended = true;
		}
	};

	A.decodeAsync = function (snd) {
		var ctx = A.ensureCtx();
		if (!ctx || !snd.rawBytes || snd.decoding) return;
		snd.decoding = true;
		var copy = new Uint8Array(snd.rawBytes.length);
		copy.set(snd.rawBytes);
		var onDone = function (decoded) {
			snd.decoding = false;
			snd.buffer = decoded || null;
			snd.rawBytes = null;
			if (decoded) {
				A.chans.forEach(function (ch) {
					if (ch.soundId === snd.id && ch.active && !ch.paused && !ch.src) {
						A.startChannelPlayback(ch);
					}
				});
			} else {
				A.chans.forEach(function (ch) {
					if (ch.soundId === snd.id && !ch.loop) ch.ended = true;
				});
			}
		};
		var onFail = function () { onDone(null); };
		try {
			var p = ctx.decodeAudioData(copy.buffer, onDone, onFail);
			if (p && typeof p.catch === "function") p.catch(onFail);
		} catch (e) {
			onFail();
		}
	};

	globalThis.__openrbxAudio = A;
	globalThis.__openrbxUnlockAudio = function () {
		A.ensureCtx();
	};
	globalThis.__openrbxSetMasterVolume = function (vol) {
		var v = Math.max(0, Math.min(1, Number(vol)));
		if (isNaN(v)) v = 0.8;
		A.masterVol = v;
		if (A.masterGain && A.ctx) {
			A.masterGain.gain.setValueAtTime(v, A.ctx.currentTime);
		}
	};
});

EM_JS(int, wasm_audio_create_sound, (const uint8_t* ptr, int len, int is3d), {
	var A = globalThis.__openrbxAudio;
	if (!A || len <= 0 || !ptr) return 0;
	var id = A.nextSoundId++;
	var snd = { id: id, is3d: !!is3d, buffer: null, decoding: false, rawBytes: null };
	if (!A.headless) {
		var slice = HEAPU8.subarray(ptr, ptr + len);
		var ctx = A.ensureCtx();
		if (ctx) {
			snd.buffer = A.decodeWavSync(ctx, slice);
		}
		if (!snd.buffer) {
			snd.rawBytes = new Uint8Array(len);
			snd.rawBytes.set(slice);
			if (ctx) A.decodeAsync(snd);
		}
	}
	A.sounds.set(id, snd);
	return id;
});

EM_JS(void, wasm_audio_release_sound, (int soundId), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	A.sounds.delete(soundId);
});

EM_JS(int, wasm_audio_play, (int soundId, int paused, int loop), {
	var A = globalThis.__openrbxAudio;
	if (!A || !A.sounds.has(soundId)) return 0;
	var snd = A.sounds.get(soundId);
	var id = A.nextChanId++;
	var ch = {
		id: id,
		soundId: soundId,
		is3d: snd.is3d,
		loop: !!loop,
		paused: !!paused,
		volume: 0.5,
		x: 0, y: 0, z: 0,
		has3d: false,
		offset: 0,
		startedAt: 0,
		src: null,
		gain: null,
		pan: null,
		ended: false,
		active: true
	};
	A.chans.set(id, ch);
	if (!ch.paused) A.startChannelPlayback(ch);
	return id;
});

EM_JS(void, wasm_audio_chan_set_paused, (int chanId, int paused), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ch = A.chans.get(chanId);
	if (!ch || !ch.active) return;
	var wantPaused = !!paused;
	if (ch.paused === wantPaused) return;
	ch.paused = wantPaused;
	if (wantPaused) {
		if (ch.src && A.ctx) {
			ch.offset = Math.max(0, A.ctx.currentTime - ch.startedAt);
		}
		A.stopSourceNode(ch);
	} else {
		ch.ended = false;
		A.startChannelPlayback(ch);
	}
});

EM_JS(void, wasm_audio_chan_set_volume, (int chanId, float vol), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ch = A.chans.get(chanId);
	if (!ch) return;
	ch.volume = vol;
	A.applyChanGainPan(ch);
});

EM_JS(void, wasm_audio_chan_set_loop, (int chanId, int loop), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ch = A.chans.get(chanId);
	if (!ch) return;
	ch.loop = !!loop;
	if (ch.src) ch.src.loop = ch.loop;
});

EM_JS(void, wasm_audio_chan_set_3d, (int chanId, float x, float y, float z), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ch = A.chans.get(chanId);
	if (!ch) return;
	ch.x = x; ch.y = y; ch.z = z;
	ch.has3d = true;
	A.applyChanGainPan(ch);
});

EM_JS(int, wasm_audio_chan_is_ended, (int chanId), {
	var A = globalThis.__openrbxAudio;
	if (!A) return 1;
	var ch = A.chans.get(chanId);
	if (!ch || !ch.active) return 1;
	return ch.ended ? 1 : 0;
});

EM_JS(void, wasm_audio_chan_stop, (int chanId), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ch = A.chans.get(chanId);
	if (!ch) return;
	ch.active = false;
	A.stopSourceNode(ch);
	if (ch.pan) { try { ch.pan.disconnect(); } catch (e) {} ch.pan = null; }
	if (ch.gain) { try { ch.gain.disconnect(); } catch (e) {} ch.gain = null; }
	A.chans.delete(chanId);
});

EM_JS(void, wasm_audio_set_3d_settings, (float doppler, float distFactor, float rolloff), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	if (distFactor > 0) A.distFactor = distFactor;
	if (rolloff >= 0) A.rolloff = rolloff;
});

EM_JS(void, wasm_audio_set_listener, (float px, float py, float pz, float fx, float fy, float fz, float ux, float uy, float uz), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	A.lx = px; A.ly = py; A.lz = pz;
	/* right = normalize(forward x up) */
	var rx = fy * uz - fz * uy;
	var ry = fz * ux - fx * uz;
	var rz = fx * uy - fy * ux;
	var len = Math.hypot(rx, ry, rz) || 1;
	A.rx = rx / len; A.ry = ry / len; A.rz = rz / len;
});

EM_JS(void, wasm_audio_update, (), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	if (A.headless) {
		A.chans.forEach(function (ch) {
			if (!ch.paused && !ch.loop) ch.ended = true;
		});
		return;
	}
	A.chans.forEach(function (ch) {
		if (ch.active && !ch.paused && ch.is3d && ch.gain) {
			A.applyChanGainPan(ch);
		}
	});
});

EM_JS(void, wasm_audio_stop_all, (), {
	var A = globalThis.__openrbxAudio;
	if (!A) return;
	var ids = Array.from(A.chans.keys());
	for (var i = 0; i < ids.length; i++) {
		var ch = A.chans.get(ids[i]);
		if (ch) {
			ch.active = false;
			A.stopSourceNode(ch);
			if (ch.pan) { try { ch.pan.disconnect(); } catch (e) {} }
			if (ch.gain) { try { ch.gain.disconnect(); } catch (e) {} }
		}
	}
	A.chans.clear();
});

EM_JS(void, wasm_audio_set_master_volume, (float vol), {
	if (globalThis.__openrbxSetMasterVolume) {
		globalThis.__openrbxSetMasterVolume(vol);
	}
});

namespace {

constexpr int kMaxFmodChannels = 128;

struct WasmFmodSound {
	int jsId = 0;
	FMOD_MODE mode = FMOD_DEFAULT;
	int loopCount = 0;
};

struct WasmFmodChannel {
	int jsChanId = 0;
	FMOD_MODE mode = FMOD_DEFAULT;
	int loopCount = 0;
	float volume = 0.5f;
	bool paused = true;
	bool active = false;
	void* userdata = nullptr;
	FMOD_CHANNEL_CALLBACK callback = nullptr;
};

struct WasmFmodSystem {
	WasmFmodChannel channels[kMaxFmodChannels];
	int nextCursor = 0;
};

WasmFmodSystem* g_fmodSystem = nullptr;

} /* namespace */

extern "C" {

void rbx_wasm_audio_set_master_volume(float vol)
{
	wasm_audio_init();
	wasm_audio_set_master_volume(vol);
}

FMOD_RESULT F_API FMOD_Memory_Initialize(void*, int, FMOD_MEMORY_ALLOCCALLBACK, FMOD_MEMORY_REALLOCCALLBACK, FMOD_MEMORY_FREECALLBACK)
{
	return FMOD_OK;
}

FMOD_RESULT F_API FMOD_Memory_GetStats(int* cur, int* max)
{
	if (cur) *cur = 0;
	if (max) *max = 0;
	return FMOD_OK;
}

FMOD_RESULT F_API FMOD_Channel_GetUserData(FMOD_CHANNEL* channel, void** userdata)
{
	if (userdata) {
		auto* ch = reinterpret_cast<WasmFmodChannel*>(channel);
		*userdata = ch ? ch->userdata : nullptr;
	}
	return FMOD_OK;
}

FMOD_RESULT F_API FMOD_System_Create(FMOD_SYSTEM** sys)
{
	if (!sys) return FMOD_ERR_INVALID_PARAM;
	wasm_audio_init();
	if (!g_fmodSystem) {
		g_fmodSystem = new WasmFmodSystem();
	}
	*sys = reinterpret_cast<FMOD_SYSTEM*>(g_fmodSystem);
	return FMOD_OK;
}

} /* extern "C" */

namespace FMOD {

FMOD_RESULT F_API System::release()
{
	wasm_audio_stop_all();
	auto* self = reinterpret_cast<WasmFmodSystem*>(this);
	if (self) {
		for (int i = 0; i < kMaxFmodChannels; ++i) {
			self->channels[i] = WasmFmodChannel{};
		}
		if (self == g_fmodSystem) g_fmodSystem = nullptr;
		delete self;
	}
	return FMOD_OK;
}

FMOD_RESULT F_API System::getDriverName(int, char* name, int namelen)
{
	if (name && namelen > 0) {
		std::strncpy(name, "WebAudio", static_cast<size_t>(namelen - 1));
		name[namelen - 1] = '\0';
	}
	return FMOD_OK;
}

FMOD_RESULT F_API System::getDriverCaps(int, FMOD_CAPS* caps, int* minfreq, int* maxfreq, FMOD_SPEAKERMODE* mode)
{
	if (caps) *caps = FMOD_CAPS_NONE;
	if (minfreq) *minfreq = 8000;
	if (maxfreq) *maxfreq = 48000;
	if (mode) *mode = FMOD_SPEAKERMODE_STEREO;
	return FMOD_OK;
}

FMOD_RESULT F_API System::getDriver(int* driver)
{
	if (driver) *driver = 0;
	return FMOD_OK;
}

FMOD_RESULT F_API System::setHardwareChannels(int, int, int, int) { return FMOD_OK; }
FMOD_RESULT F_API System::setDSPBufferSize(unsigned int, int) { return FMOD_OK; }
FMOD_RESULT F_API System::setSpeakerMode(FMOD_SPEAKERMODE) { return FMOD_OK; }
FMOD_RESULT F_API System::init(int, FMOD_INITFLAGS, void*) { return FMOD_OK; }

FMOD_RESULT F_API System::getVersion(unsigned int* version)
{
	if (version) *version = FMOD_VERSION;
	return FMOD_OK;
}

FMOD_RESULT F_API System::update()
{
	auto* self = reinterpret_cast<WasmFmodSystem*>(this);
	if (!self) return FMOD_ERR_INVALID_HANDLE;
	wasm_audio_update();
	for (int i = 0; i < kMaxFmodChannels; ++i) {
		WasmFmodChannel& ch = self->channels[i];
		if (ch.active && !ch.paused && wasm_audio_chan_is_ended(ch.jsChanId)) {
			FMOD_CHANNEL_CALLBACK cb = ch.callback;
			int oldJs = ch.jsChanId;
			ch.active = false;
			ch.paused = true;
			ch.jsChanId = 0;
			wasm_audio_chan_stop(oldJs);
			if (cb) {
				cb(reinterpret_cast<FMOD_CHANNEL*>(&ch), FMOD_CHANNEL_CALLBACKTYPE_END, 0, 0, 0);
			}
			ch.userdata = nullptr;
			ch.callback = nullptr;
		}
	}
	return FMOD_OK;
}

FMOD_RESULT F_API System::set3DSettings(float doppler, float distFactor, float rolloff)
{
	wasm_audio_set_3d_settings(doppler, distFactor, rolloff);
	return FMOD_OK;
}

FMOD_RESULT F_API System::set3DListenerAttributes(
	int, const FMOD_VECTOR* pos, const FMOD_VECTOR*, const FMOD_VECTOR* forward, const FMOD_VECTOR* up
)
{
	float px = pos ? pos->x : 0.0f, py = pos ? pos->y : 0.0f, pz = pos ? pos->z : 0.0f;
	float fx = forward ? forward->x : 0.0f, fy = forward ? forward->y : 0.0f, fz = forward ? forward->z : -1.0f;
	float ux = up ? up->x : 0.0f, uy = up ? up->y : 1.0f, uz = up ? up->z : 0.0f;
	wasm_audio_set_listener(px, py, pz, fx, fy, fz, ux, uy, uz);
	return FMOD_OK;
}

FMOD_RESULT F_API System::setReverbProperties(const FMOD_REVERB_PROPERTIES*) { return FMOD_OK; }

FMOD_RESULT F_API System::createSound(const char* data, FMOD_MODE mode, FMOD_CREATESOUNDEXINFO* exinfo, Sound** sound)
{
	if (!sound) return FMOD_ERR_INVALID_PARAM;
	*sound = nullptr;
	if (!data || !(mode & FMOD_OPENMEMORY) || !exinfo || exinfo->length == 0) {
		return FMOD_ERR_INVALID_PARAM;
	}
	int jsId = wasm_audio_create_sound(
		reinterpret_cast<const uint8_t*>(data),
		static_cast<int>(exinfo->length),
		(mode & FMOD_3D) ? 1 : 0
	);
	if (jsId <= 0) return FMOD_ERR_FORMAT;
	auto* s = new WasmFmodSound();
	s->jsId = jsId;
	s->mode = mode;
	s->loopCount = (mode & FMOD_LOOP_NORMAL) ? -1 : 0;
	*sound = reinterpret_cast<Sound*>(s);
	return FMOD_OK;
}

FMOD_RESULT F_API System::playSound(FMOD_CHANNELINDEX, Sound* sound, bool paused, Channel** channel)
{
	auto* self = reinterpret_cast<WasmFmodSystem*>(this);
	auto* snd = reinterpret_cast<WasmFmodSound*>(sound);
	if (!self || !snd || !channel) return FMOD_ERR_INVALID_PARAM;

	int chosen = -1;
	for (int n = 0; n < kMaxFmodChannels; ++n) {
		int idx = (self->nextCursor + n) % kMaxFmodChannels;
		if (!self->channels[idx].active) {
			chosen = idx;
			break;
		}
	}
	if (chosen < 0) {
		/* Steal an unattached one-shot channel first if all 128 slots are occupied */
		for (int n = 0; n < kMaxFmodChannels; ++n) {
			int idx = (self->nextCursor + n) % kMaxFmodChannels;
			if (self->channels[idx].userdata == nullptr) {
				chosen = idx;
				break;
			}
		}
		if (chosen < 0) chosen = self->nextCursor % kMaxFmodChannels;
		WasmFmodChannel& victim = self->channels[chosen];
		if (victim.active && victim.jsChanId > 0) {
			wasm_audio_chan_stop(victim.jsChanId);
		}
		victim = WasmFmodChannel{};
	}
	self->nextCursor = (chosen + 1) % kMaxFmodChannels;

	bool isLoop = (snd->mode & FMOD_LOOP_NORMAL) != 0 && snd->loopCount != 0;
	int jsChanId = wasm_audio_play(snd->jsId, paused ? 1 : 0, isLoop ? 1 : 0);
	if (jsChanId <= 0) return FMOD_ERR_INTERNAL;

	WasmFmodChannel& ch = self->channels[chosen];
	ch.jsChanId = jsChanId;
	ch.mode = snd->mode;
	ch.loopCount = snd->loopCount;
	ch.volume = 0.5f;
	ch.paused = paused;
	ch.active = true;
	ch.userdata = nullptr;
	ch.callback = nullptr;

	*channel = reinterpret_cast<Channel*>(&ch);
	return FMOD_OK;
}

FMOD_RESULT F_API Sound::release()
{
	auto* snd = reinterpret_cast<WasmFmodSound*>(this);
	if (!snd) return FMOD_ERR_INVALID_HANDLE;
	wasm_audio_release_sound(snd->jsId);
	delete snd;
	return FMOD_OK;
}

FMOD_RESULT F_API Sound::setMode(FMOD_MODE mode)
{
	auto* snd = reinterpret_cast<WasmFmodSound*>(this);
	if (!snd) return FMOD_ERR_INVALID_HANDLE;
	snd->mode = mode;
	return FMOD_OK;
}

FMOD_RESULT F_API Sound::getMode(FMOD_MODE* mode)
{
	auto* snd = reinterpret_cast<WasmFmodSound*>(this);
	if (!snd) return FMOD_ERR_INVALID_HANDLE;
	if (mode) *mode = snd->mode;
	return FMOD_OK;
}

FMOD_RESULT F_API Sound::setLoopCount(int count)
{
	auto* snd = reinterpret_cast<WasmFmodSound*>(this);
	if (!snd) return FMOD_ERR_INVALID_HANDLE;
	snd->loopCount = count;
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::stop()
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_OK;
	int oldJs = ch->jsChanId;
	ch->active = false;
	ch->paused = true;
	ch->jsChanId = 0;
	wasm_audio_chan_stop(oldJs);
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setPaused(bool paused)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	ch->paused = paused;
	wasm_audio_chan_set_paused(ch->jsChanId, paused ? 1 : 0);
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::getPaused(bool* paused)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) {
		if (paused) *paused = true;
		return FMOD_ERR_INVALID_HANDLE;
	}
	if (paused) *paused = ch->paused;
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setVolume(float volume)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	ch->volume = volume;
	wasm_audio_chan_set_volume(ch->jsChanId, volume);
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::isPlaying(bool* isplaying)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) {
		if (isplaying) *isplaying = false;
		return FMOD_ERR_INVALID_HANDLE;
	}
	if (!ch->paused && wasm_audio_chan_is_ended(ch->jsChanId)) {
		if (isplaying) *isplaying = false;
		return FMOD_OK;
	}
	if (isplaying) *isplaying = true;
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setMode(FMOD_MODE mode)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	ch->mode = mode;
	bool loop = (ch->mode & FMOD_LOOP_NORMAL) != 0 && ch->loopCount != 0;
	wasm_audio_chan_set_loop(ch->jsChanId, loop ? 1 : 0);
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::getMode(FMOD_MODE* mode)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	if (mode) *mode = ch->mode;
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setCallback(FMOD_CHANNEL_CALLBACKTYPE type, FMOD_CHANNEL_CALLBACK callback, int)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	if (type == FMOD_CHANNEL_CALLBACKTYPE_END) {
		ch->callback = callback;
	}
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::set3DAttributes(const FMOD_VECTOR* pos, const FMOD_VECTOR*)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	if (pos) {
		wasm_audio_chan_set_3d(ch->jsChanId, pos->x, pos->y, pos->z);
	}
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setLoopCount(int count)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch || !ch->active) return FMOD_ERR_INVALID_HANDLE;
	ch->loopCount = count;
	bool loop = (ch->mode & FMOD_LOOP_NORMAL) != 0 && ch->loopCount != 0;
	wasm_audio_chan_set_loop(ch->jsChanId, loop ? 1 : 0);
	return FMOD_OK;
}

FMOD_RESULT F_API Channel::setUserData(void* userdata)
{
	auto* ch = reinterpret_cast<WasmFmodChannel*>(this);
	if (!ch) return FMOD_ERR_INVALID_HANDLE;
	ch->userdata = userdata;
	return FMOD_OK;
}

} /* namespace FMOD */
