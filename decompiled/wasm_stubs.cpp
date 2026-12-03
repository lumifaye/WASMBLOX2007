#include <cstring>
#include <sys/sysinfo.h>
// minimal fmod ex and libcurl link stubs for single-threaded browser builds
#include <curl/curl.h>
#include <fmod.hpp>
#include <cstdlib>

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

FMOD_RESULT F_API FMOD_Memory_Initialize(void*, int, FMOD_MEMORY_ALLOCCALLBACK, FMOD_MEMORY_REALLOCCALLBACK, FMOD_MEMORY_FREECALLBACK)
{
	return FMOD_ERR_INITIALIZATION;
}
FMOD_RESULT F_API FMOD_Memory_GetStats(int* cur, int* max)
{
	if (cur) *cur = 0;
	if (max) *max = 0;
	return FMOD_OK;
}
int sysinfo(struct sysinfo* info)
{
	if (info) {
		std::memset(info, 0, sizeof(*info));
		info->totalram = 512UL * 1024UL * 1024UL;
		info->mem_unit = 1;
	}
	return 0;
}

FMOD_RESULT F_API FMOD_Channel_GetUserData(FMOD_CHANNEL*, void** userdata)
{
	if (userdata) {
		*userdata = nullptr;
	}
	return FMOD_OK;
}

FMOD_RESULT F_API FMOD_System_Create(FMOD_SYSTEM** sys)
{
	if (sys) *sys = nullptr;
	return FMOD_ERR_INITIALIZATION;
}

} // extern "C"

namespace FMOD {

FMOD_RESULT F_API System::release() { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::getDriverName(int, char* name, int namelen)
{
	if (name && namelen > 0) name[0] = '\0';
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API System::getDriverCaps(int, FMOD_CAPS*, int*, int*, FMOD_SPEAKERMODE*) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::getDriver(int* driver)
{
	if (driver) *driver = 0;
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API System::setHardwareChannels(int, int, int, int) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::setDSPBufferSize(unsigned int, int) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::setSpeakerMode(FMOD_SPEAKERMODE) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::init(int, FMOD_INITFLAGS, void*) { return FMOD_ERR_INITIALIZATION; }
FMOD_RESULT F_API System::getVersion(unsigned int* version)
{
	if (version) *version = 0;
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API System::update() { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::set3DSettings(float, float, float) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::set3DListenerAttributes(int, const FMOD_VECTOR*, const FMOD_VECTOR*, const FMOD_VECTOR*, const FMOD_VECTOR*)
{
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API System::setReverbProperties(const FMOD_REVERB_PROPERTIES*) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API System::createSound(const char*, FMOD_MODE, FMOD_CREATESOUNDEXINFO*, Sound** sound)
{
	if (sound) *sound = nullptr;
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API System::playSound(FMOD_CHANNELINDEX, Sound*, bool, Channel** channel)
{
	if (channel) *channel = nullptr;
	return FMOD_ERR_INVALID_HANDLE;
}

FMOD_RESULT F_API Sound::release() { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Sound::setMode(FMOD_MODE) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Sound::getMode(FMOD_MODE*) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Sound::setLoopCount(int) { return FMOD_ERR_INVALID_HANDLE; }

FMOD_RESULT F_API Channel::stop() { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::setPaused(bool) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::getPaused(bool* paused)
{
	if (paused) *paused = true;
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API Channel::setVolume(float) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::isPlaying(bool* isplaying)
{
	if (isplaying) *isplaying = false;
	return FMOD_ERR_INVALID_HANDLE;
}
FMOD_RESULT F_API Channel::setMode(FMOD_MODE) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::getMode(FMOD_MODE*) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::setCallback(FMOD_CHANNEL_CALLBACKTYPE, FMOD_CHANNEL_CALLBACK, int) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::set3DAttributes(const FMOD_VECTOR*, const FMOD_VECTOR*) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::setLoopCount(int) { return FMOD_ERR_INVALID_HANDLE; }
FMOD_RESULT F_API Channel::setUserData(void*) { return FMOD_ERR_INVALID_HANDLE; }

} // namespace FMOD
