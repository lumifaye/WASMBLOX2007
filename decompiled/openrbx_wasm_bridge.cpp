// reconstructed c++ browser bridge translation unit from openrbx.wasm
// paired against upstream gplv3 OpenRBX-org/OpenRBX (commit 4c44c24)
// license: gnu general public license v3.0 (gplv3), matching upstream OpenRBX

#include "appdraw/AdornG3D.h"
#include "humanoid/Humanoid.h"
#include "network/API.h"
#include "network/Client.h"
#include "network/Player.h"
#include "network/Players.h"
#include "network/Server.h"
#include "rbxview/View.h"
#include "ViewBase.h"
#include "renderlib/Mesh.h"
#include "script/ScriptContext.h"
#include "security/SecurityContext.h"
#include "util/ContentProvider.h"
#include "util/FrameInterpolator.h"
#include "util/IMetric.h"
#include "util/Profiling.h"
#include "util/RunStateOwner.h"
#include "util/Sound.h"
#include "util/Timer.h"
#include "util/UIEvent.h"
#include "util/UserInputBase.h"
#include "util/standardout.h"
#include "v8datamodel/Camera.h"
#include "v8datamodel/Commands.h"
#include "v8datamodel/DataModel.h"
#include "v8datamodel/DocumentVerbs.h"
#include "v8datamodel/TimeState.h"
#include "v8datamodel/UserController.h"
#include "v8datamodel/Workspace.h"
#include "script/Script.h"
#include "v8datamodel/Accoutrement.h"
#include "v8datamodel/DebugSettings.h"
#include "v8datamodel/Decal.h"
#include "v8datamodel/GameSettings.h"
#include "v8datamodel/GlobalSettings.h"
#include "v8datamodel/ModelInstance.h"
#include "v8datamodel/PartInstance.h"
#include "v8datamodel/Selection.h"
#include "v8datamodel/Team.h"
#include "v8datamodel/Visit.h"
#include "v8datamodel/custommesh.h"
#include "v8datamodel/factoryregistration.h"
#include "v8tree/Service.h"
#include "v8tree/Verb.h"

#include <G3D/GImage.h>
#include <G3D/Rect2D.h>
#include <G3D/Vector2.h>
#include <G3D/Vector2int16.h>
#include <GL/osmesa.h>
#include <GLG3D/GWindow.h>
#include <GLG3D/RenderDevice.h>
#include <emscripten/emscripten.h>

#include <cstdint>
#include <cstdio>
#include <cstring>
#include <exception>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

extern "C" void rbx_wasm_audio_set_master_volume(float vol);
extern "C" void rbx_wasm_net_set_local_ip(const char* ip);
extern "C" void rbx_wasm_net_enqueue(
	unsigned int srcBinaryAddr,
	unsigned short srcPort,
	unsigned short dstPort,
	const unsigned char* data,
	int len
);
extern "C" void rbx_wasm_net_pump_all();
namespace RBX {
extern bool g_rbx_mobile_mode;
}

namespace {

// forwards RBX::StandardOut messages to browser stdout so openrbx.js Module.print routes them to engineLine.
// matches vtable @ 645624 and prefix table @ 645760 ("", "[info] ", "[warn] ", "[error] ").
class LogForwarder : public RBX::Listener<RBX::StandardOut, RBX::StandardOutMessage>
{
public:
	void onEvent(const RBX::StandardOut*, RBX::StandardOutMessage message) override
	{
		static const char* const kPrefixes[4] = {"", "[info] ", "[warn] ", "[error] "};
		const unsigned idx = static_cast<unsigned>(message.type);
		const char* prefix = idx < 4 ? kPrefixes[idx] : "";
		std::fprintf(stdout, "%s%s\n", prefix, message.message.c_str());
		std::fflush(stdout);
	}
};

// tracks browser mouse coordinates and a 512-entry sdl key table inside State (offset +44, size 548 bytes).
// matches vtable @ 645456 (functions 14384..14386).
class WebUserInput : public RBX::UserInputBase
{
public:
	G3D::Vector2 mousePos{0.0f, 0.0f};
	int reserved = 0;
	bool keys[512]{};

	G3D::Vector2 getCursorPosition() override { return mousePos; }

	void setWrapMode(WrapMode) override {}

	WrapMode getWrapMode() const override { return WRAP_AUTO; }

	void centerCursor() override {}

	bool keyDown(SDLKey key) const override
	{
		const unsigned code = static_cast<unsigned>(key);
		return code < 512 && keys[code];
	}

	void setKeyState(SDLKey key, bool down) override
	{
		const unsigned code = static_cast<unsigned>(key);
		if (code < 512) {
			keys[code] = down;
		}
	}
};

// stub metric provider passed to RBX::DataModel::renderPass2d (State offset +592).
// matches vtable @ 645540 (shares empty string stub f_dfu @ 14355).
class WebMetric : public RBX::IMetric
{
public:
	std::string getMetric(const std::string&) const override { return std::string(); }
};

// offscreen Mesa-6.5 OSMesa G3D::GWindow target backed by an rgba8 G3D::GImage (52 bytes).
// matches vtable @ 645784 (functions 14359, 14390..14398).
class WebWindow : public G3D::GWindow
{
public:
	OSMesaContext ctx = nullptr;
	G3D::GImage image;

	WebWindow(int w, int h) : image(w, h, 4)
	{
		ctx = OSMesaCreateContextExt(OSMESA_RGBA, 16, 8, 0, nullptr);
		if (!ctx) {
			throw std::runtime_error("OSMesaCreateContext failed");
		}
	}

	~WebWindow() override
	{
		if (ctx) {
			OSMesaDestroyContext(ctx);
			ctx = nullptr;
		}
	}

	void reallyMakeCurrent() const override
	{
		if (!OSMesaMakeCurrent(ctx, const_cast<G3D::uint8*>(image.byte()), GL_UNSIGNED_BYTE, image.width, image.height)) {
			throw std::runtime_error("OSMesaMakeCurrent failed");
		}
		OSMesaPixelStore(OSMESA_Y_UP, 0);
	}

	void resizeBuffer(int w, int h)
	{
		image.resize(w, h, 4);
		reallyMakeCurrent();
	}

	void getSettings(G3D::GWindow::Settings& settings) const override
	{
		settings = G3D::GWindow::Settings();
		settings.width = image.width;
		settings.height = image.height;
		settings.rgbBits = 8;
		settings.alphaBits = 8;
		settings.depthBits = 16;
		settings.stencilBits = 0;
	}

	int width() const override { return image.width; }

	int height() const override { return image.height; }

	G3D::Rect2D dimensions() const override
	{
		return G3D::Rect2D::xywh(0.0f, 0.0f, static_cast<float>(image.width), static_cast<float>(image.height));
	}

	void setDimensions(const G3D::Rect2D&) override {}

	void setPosition(int, int) override {}

	bool hasFocus() const override { return true; }

	std::string getAPIVersion() const override { return "OSMesa"; }

	std::string getAPIName() const override { return "OSMesa"; }

	void setGammaRamp(const G3D::Array<G3D::uint16>&) override {}

	void setCaption(const std::string&) override {}

	int numJoysticks() const override { return 0; }

	std::string joystickName(unsigned int) override { return std::string(); }

	std::string caption() override { return "OpenRBX"; }

	void swapGLBuffers() override {}

	void notifyResize(int, int) override {}

	void setRelativeMousePosition(double, double) override {}

	void setRelativeMousePosition(const G3D::Vector2&) override {}

	void getRelativeMouseState(G3D::Vector2& pos, G3D::uint8& buttons) const override
	{
		pos = G3D::Vector2(0.0f, 0.0f);
		buttons = 0;
	}

	void getRelativeMouseState(int& x, int& y, G3D::uint8& buttons) const override
	{
		x = 0;
		y = 0;
		buttons = 0;
	}

	void getRelativeMouseState(double& x, double& y, G3D::uint8& buttons) const override
	{
		x = 0.0;
		y = 0.0;
		buttons = 0;
	}

	void getJoystickState(unsigned int, G3D::Array<float>& axis, G3D::Array<bool>& button) override
	{
		axis.clear();
		button.clear();
	}

	void setInputCapture(bool) override {}

	bool inputCapture() const override { return false; }

	void setMouseVisible(bool) override {}

	bool mouseVisible() const override { return false; }
};

// forwards top-bar shell verbs ("Exit", "ToggleFullScreen", "Help", "TogglePlayMode",
// "ToggleToolbox", "LockPlayMode", "ReportAbuse") to Module.onVerb in javascript.
// matches vtable @ 645996 and EM_ASM @ 756024 (functions 14365, 14399..14401).
class ShellVerb : public RBX::Verb
{
	std::string verbName;
	bool enabled;

public:
	ShellVerb(RBX::VerbContainer* container, const char* name, bool isEnabled)
		: RBX::Verb(container, std::string(name)), verbName(name), enabled(isEnabled)
	{
	}

	bool isEnabled() const override { return enabled; }

	bool isChecked() const override { return false; }

	void doIt(RBX::IDataState*) override
	{
		EM_ASM({ if (Module.onVerb) Module.onVerb(UTF8ToString($0)); }, verbName.c_str());
	}
};

class ChatForwarder : public RBX::Listener<RBX::Network::Players, RBX::Network::ChatMessage>
{
public:
	RBX::Network::Players* boundPlayers = nullptr;

	void bind(RBX::Network::Players* players)
	{
		if (boundPlayers == players) {
			return;
		}
		if (boundPlayers) {
			RBX::stopListening<RBX::Network::Players, RBX::Network::ChatMessage>(boundPlayers, this);
		}
		boundPlayers = players;
		if (boundPlayers) {
			RBX::startListening<RBX::Network::Players, RBX::Network::ChatMessage>(boundPlayers, this);
		}
	}

	void onEvent(const RBX::Network::Players*, RBX::Network::ChatMessage event) override
	{
		const char* sender = event.source ? event.source->getName().c_str() : "Server";
		EM_ASM(
			{
				if (Module && typeof Module._onChat === "function") {
					Module._onChat(UTF8ToString($0), UTF8ToString($1));
				}
			},
			sender,
			event.message.c_str()
		);
	}
};

// 624-byte engine singleton stored at 841208 (g_state).
struct State
{
	std::shared_ptr<RBX::DataModel> dataModel;               // +0
	std::vector<std::unique_ptr<RBX::Verb>> extraVerbs;      // +8
	std::unique_ptr<RBX::DocumentVerbs> documentVerbs;       // +20
	std::unique_ptr<WebWindow> window;                       // +24
	std::unique_ptr<G3D::RenderDevice> renderDevice;         // +28
	std::unique_ptr<RBX::AdornG3D> adorn;                    // +32
	std::unique_ptr<RBX::View::View> view;                   // +36
	std::unique_ptr<LogForwarder> logForwarder;              // +40
	ChatForwarder chatForwarder;
	WebUserInput input;                                      // +44  (548 bytes)
	WebMetric metric;                                        // +592 (4 bytes + 4-byte align)
	double nextStepTime = 0.0;                               // +600
	int totalSteps = 0;                                      // +608
	bool hideGui = false;                                    // +612
	bool headless = false;
	int width = 0;                                           // +616
	int height = 0;                                          // +620
	int qualityLevel = 1;                                    // 0=turbo, 1=balanced, 2=high
};

State* g_state = nullptr;            // @ 841208
double g_perfStepMs = 0.0;           // @ 841216
double g_perfStepsPerFrame = 0.0;    // @ 841224
double g_perfRenderMs = 0.0;         // @ 841232
double g_perfFlipMs = 0.0;           // @ 841240

void logError(const char* context, const std::exception& e)
{
	std::fprintf(stdout, "[error] %s: %s\n", context, e.what());
	std::fflush(stdout);
}

RBX::Verb* findVerb(RBX::DataModel* dm, const char* name)
{
	if (!dm || !name) {
		return nullptr;
	}
	const std::string key(name);
	if (RBX::Verb* v = dm->getVerb(key)) {
		return v;
	}
	if (RBX::Workspace* ws = dm->getWorkspace()) {
		return ws->getVerb(key);
	}
	return nullptr;
}

double nowSeconds()
{
	// matches f_tuc() (@ 2593): monotonic seconds from G3D::System::time() / RBX timer.
	return RBX::getRealTime();
}

void attachDataModelServices(State* state)
{
	RBX::DataModel::Lock lock(state->dataModel);
	state->dataModel->create<RBX::Soundscape::SoundService>();
	state->chatForwarder.bind(state->dataModel->create<RBX::Network::Players>());

	if (state->headless) {
		return;
	}

	RBX::Workspace* workspace = state->dataModel->getWorkspace();

	// optional /verbs.txt override in memfs; defaults to all 10 camera commands.
	std::string enabledVerbs = "fixed panleft panright tiltup tiltdown zoomin zoomout center extents modelview";
	if (std::FILE* vf = std::fopen("/verbs.txt", "r")) {
		char buf[256]{};
		std::fread(buf, 1, sizeof(buf) - 1, vf);
		std::fclose(vf);
		enabledVerbs = buf;
	}

	auto hasToken = [&enabledVerbs](const char* token) {
		return enabledVerbs.find(token) != std::string::npos;
	};

	if (hasToken("fixed")) {
		state->extraVerbs.push_back(std::make_unique<RBX::FixedCameraCommand>(workspace));
	}
	if (hasToken("panleft")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraPanLeftCommand>(workspace));
	}
	if (hasToken("panright")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraPanRightCommand>(workspace));
	}
	if (hasToken("tiltup")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraTiltUpCommand>(workspace));
	}
	if (hasToken("tiltdown")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraTiltDownCommand>(workspace));
	}
	if (hasToken("zoomin")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraZoomInCommand>(workspace));
	}
	if (hasToken("zoomout")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraZoomOutCommand>(workspace));
	}
	if (hasToken("center")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraCenterCommand>(workspace));
	}
	if (hasToken("extents")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraZoomExtentsCommand>(workspace));
	}
	if (hasToken("modelview")) {
		state->extraVerbs.push_back(std::make_unique<RBX::CameraModelViewCommand>(workspace));
	}

	state->documentVerbs = std::make_unique<RBX::DocumentVerbs>(state->dataModel.get());

	RBX::DataModel* dm = state->dataModel.get();
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "Exit", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "ToggleFullScreen", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "Help", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "TogglePlayMode", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "ToggleToolbox", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "LockPlayMode", true));
	state->extraVerbs.push_back(std::make_unique<ShellVerb>(dm, "ReportAbuse", false));

	state->dataModel->buildGui(state->adorn.get());
	state->dataModel->create<RBX::ControllerService>()->setHardwareDevice(&state->input);
}

} // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE
int rbx_init(int width, int height, const char* contentPath)
{
	if (g_state) {
		return 0;
	}

	try {
		RBX::Profiling::init(true);
		static RBX::FactoryRegistrator s_factoryRegistrator;
		(void) s_factoryRegistrator;

		// enable WebAudio-backed FMOD sound and disable high-poly shadow bevel meshes on single-threaded OSMesa.
		RBX::Soundscape::SoundService::soundDisabled = false;
		RBX::GameSettings::singleton().soundEnabled = true;
		RBX::ViewBase::getShadowsEnabled() = false;
		RBX::Network::API::init("0, 3, 676, 0");

		if (contentPath && contentPath[0] != '\0') {
			RBX::ContentProvider::singleton().setAssetFolder(contentPath);
		}

		g_state = new State();
		g_state->width = width;
		g_state->height = height;
		g_state->headless = false;

		g_state->logForwarder = std::make_unique<LogForwarder>();
		if (std::shared_ptr<RBX::StandardOut> out = RBX::StandardOut::singleton()) {
			RBX::startListening<RBX::StandardOut, RBX::StandardOutMessage>(out.get(), g_state->logForwarder.get());
		}

		g_state->window = std::make_unique<WebWindow>(width, height);
		g_state->window->makeCurrent();

		RBX::Render::Mesh::makeVAR();
		RBX::Render::Mesh::varDirty = true;

		g_state->renderDevice = std::make_unique<G3D::RenderDevice>();
		g_state->renderDevice->init(g_state->window.get(), nullptr);

		// 10 mib texture cache for 2d gui + adorn textures.
		g_state->adorn = std::make_unique<RBX::AdornG3D>(g_state->renderDevice.get());

		g_state->dataModel = RBX::DataModel::createDataModel();
		g_state->view = std::make_unique<RBX::View::View>(g_state->dataModel);
		attachDataModelServices(g_state);

		g_state->nextStepTime = nowSeconds();
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_init", e);
		return -1;
	}
	catch (...) {
		std::fwrite("[error] rbx_init: unknown exception\n", 1, 36, stdout);
		std::fflush(stdout);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_init_headless(const char* contentPath)
{
	if (g_state) {
		return 0;
	}

	try {
		RBX::Profiling::init(true);
		static RBX::FactoryRegistrator s_factoryRegistrator;
		(void) s_factoryRegistrator;

		RBX::Soundscape::SoundService::soundDisabled = true;
		RBX::GameSettings::singleton().soundEnabled = false;
		RBX::ViewBase::getShadowsEnabled() = false;
		RBX::Network::API::init("0, 3, 676, 0");

		if (contentPath && contentPath[0] != '\0') {
			RBX::ContentProvider::singleton().setAssetFolder(contentPath);
		}

		g_state = new State();
		g_state->headless = true;

		g_state->logForwarder = std::make_unique<LogForwarder>();
		if (std::shared_ptr<RBX::StandardOut> out = RBX::StandardOut::singleton()) {
			RBX::startListening<RBX::StandardOut, RBX::StandardOutMessage>(out.get(), g_state->logForwarder.get());
		}

		g_state->dataModel = RBX::DataModel::createDataModel();
		attachDataModelServices(g_state);
		g_state->nextStepTime = nowSeconds();
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_init_headless", e);
		return -1;
	}
	catch (...) {
		std::fwrite("[error] rbx_init_headless: unknown exception\n", 1, 45, stdout);
		std::fflush(stdout);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_reset()
{
	if (!g_state) {
		return -1;
	}
	try {
		g_state->chatForwarder.bind(nullptr);
		g_state->extraVerbs.clear();
		g_state->documentVerbs.reset();
		g_state->view.reset();
		if (g_state->dataModel) {
			RBX::DataModel::closeDataModel(g_state->dataModel, false);
			g_state->dataModel.reset();
		}
		std::memset(g_state->input.keys, 0, sizeof(g_state->input.keys));
		g_state->hideGui = false;

		g_state->dataModel = RBX::DataModel::createDataModel();
		if (!g_state->headless) {
			g_state->view = std::make_unique<RBX::View::View>(g_state->dataModel);
		}
		attachDataModelServices(g_state);
		g_state->nextStepTime = nowSeconds();
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_reset", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_resize(int width, int height)
{
	if (!g_state || g_state->headless || width < 64 || height < 64 || width > 2048 || height > 2048) {
		return -1;
	}
	if (width == g_state->width && height == g_state->height) {
		return 0;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		g_state->window->resizeBuffer(width, height);
		g_state->width = width;
		g_state->height = height;
		g_state->renderDevice->notifyResize(width, height);
		g_state->renderDevice->setViewport(
			G3D::Rect2D::xywh(0.0f, 0.0f, static_cast<float>(width), static_cast<float>(height))
		);
		if (g_state->input.mousePos.x >= static_cast<float>(width)) {
			g_state->input.mousePos.x = static_cast<float>(width - 1);
		}
		if (g_state->input.mousePos.y >= static_cast<float>(height)) {
			g_state->input.mousePos.y = static_cast<float>(height - 1);
		}
		RBX::UIEvent ev(
			&g_state->input,
			RBX::UIEvent::MOUSE_MOVE,
			G3D::Vector2int16(
				static_cast<G3D::int16>(g_state->input.mousePos.x), static_cast<G3D::int16>(g_state->input.mousePos.y)
			),
			G3D::Vector2int16(static_cast<G3D::int16>(width), static_cast<G3D::int16>(height))
		);
		g_state->dataModel->processGui(ev);
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_resize", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_set_quality(int level)
{
	if (!g_state) {
		return;
	}
	if (level < 0) {
		level = 0;
	}
	else if (level > 2) {
		level = 2;
	}
	g_state->qualityLevel = level;
}

EMSCRIPTEN_KEEPALIVE
void rbx_set_mobile_mode(int enabled)
{
	RBX::g_rbx_mobile_mode = (enabled != 0);
	if (RBX::g_rbx_mobile_mode && g_state && g_state->dataModel) {
		try {
			RBX::DataModel::Lock lock(g_state->dataModel);
			RBX::Workspace* ws = g_state->dataModel->getWorkspace();
			if (ws) {
				if (RBX::ModelInstance* character = RBX::Network::Players::findLocalCharacter(ws)) {
					if (RBX::Humanoid* humanoid = RBX::Humanoid::modelIsCharacter(character)) {
						humanoid->setWalkToPart(nullptr);
						if (RBX::PartInstance* torso = humanoid->getTorso()) {
							humanoid->setWalkToPoint(torso->getCoordinateFrame().translation);
						}
					}
				}
			}
		}
		catch (...) {
		}
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_set_volume(float volume)
{
	if (volume < 0.0f) volume = 0.0f;
	else if (volume > 1.0f) volume = 1.0f;
	rbx_wasm_audio_set_master_volume(volume);
}

EMSCRIPTEN_KEEPALIVE
std::uint8_t* rbx_frame()
{
	if (!g_state || g_state->headless) {
		return nullptr;
	}

	try {
		const double t0 = emscripten_get_now();
		const int stepsBefore = g_state->totalSteps;

		rbx_wasm_net_pump_all();

		RBX::RunService* runService = g_state->dataModel->find<RBX::RunService>();
		const bool clientPresent = RBX::Network::Client::clientIsPresent(g_state->dataModel.get(), false);
		if (runService && (runService->isRunState() || clientPresent)) {
			// run fixed-dt physics/heartbeat steps with a 10ms catch-up budget to prevent lag spirals.
			for (int i = 0; i < 3; ++i) {
				const double now = nowSeconds();
				if (now < g_state->nextStepTime) {
					break;
				}
				if (now - g_state->nextStepTime > 0.12) {
					g_state->nextStepTime = now;
				}
				if (i > 0 && (emscripten_get_now() - t0) > 10.0) {
					g_state->nextStepTime = now;
					break;
				}
				if (!runService->stepOne(g_state->dataModel, g_state->nextStepTime)) {
					break;
				}
				g_state->nextStepTime += static_cast<double>(runService->getPeriod());
				++g_state->totalSteps;
			}
			rbx_wasm_net_pump_all();
		}
		else {
			g_state->nextStepTime = nowSeconds();
		}

		const double t1 = emscripten_get_now();

		{
			RBX::DataModel::Lock lock(g_state->dataModel);
			g_state->dataModel->timeState->fpsStopwatch.tick();
			g_state->dataModel->timeState->fpsStopwatch.tock();

			if (RBX::RunService* rs = g_state->dataModel->find<RBX::RunService>()) {
				RBX::FrameInterpolator::beginRender(rs->getStepCount(), rs->getStepTime(), rs->getPeriod());
			}

			G3D::RenderDevice* rd = g_state->renderDevice.get();
			rd->pushState();
			try {
				float shadingQ = 25.0f;
				float meshQ = 55.0f;
				if (g_state->qualityLevel <= 0) {
					shadingQ = 20.0f;
					meshQ = 20.0f;
				}
				else if (g_state->qualityLevel >= 2) {
					shadingQ = 100.0f;
					meshQ = 100.0f;
				}
				g_state->view->updateSettings(shadingQ, meshQ, false, 20.0f);
				g_state->view->render(rd);
				glMatrixMode(GL_MODELVIEW);
				g_state->dataModel->renderPass3dAdorn(g_state->adorn.get());

				if (!g_state->hideGui) {
					rd->push2D();
					try {
						g_state->dataModel->renderPass2d(g_state->adorn.get(), &g_state->metric);
						rd->pop2D();
					}
					catch (const std::exception& e) {
						logError("2D GUI disabled", e);
						g_state->hideGui = true;
						rd->pop2D();
					}
				}
			}
			catch (...) {
				rd->popState();
				RBX::FrameInterpolator::endRender();
				throw;
			}

			rd->popState();
			RBX::FrameInterpolator::endRender();
		}

		const double t2 = emscripten_get_now();

		G3D::GImage& img = g_state->window->image;
		std::uint8_t* pixels = img.byte();

		// OSMESA_Y_UP=0 renders directly top-down; force alpha = 255 via SIMD-vectorized 32-bit stores.
		std::uint32_t* px32 = reinterpret_cast<std::uint32_t*>(pixels);
		const int pixelCount = img.width * img.height;
		for (int i = 0; i < pixelCount; ++i) {
			px32[i] |= 0xFF000000u;
		}

		const double t3 = emscripten_get_now();
		const double stepsThisFrame = static_cast<double>(g_state->totalSteps - stepsBefore);

		g_perfStepMs += ((t1 - t0) - g_perfStepMs) * 0.1;
		g_perfRenderMs += ((t2 - t1) - g_perfRenderMs) * 0.1;
		g_perfFlipMs += ((t3 - t2) - g_perfFlipMs) * 0.1;
		g_perfStepsPerFrame += (stepsThisFrame - g_perfStepsPerFrame) * 0.1;

		return pixels;
	}
	catch (const std::exception& e) {
		logError("rbx_frame", e);
		return nullptr;
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_show_gui(int show)
{
	if (g_state) {
		g_state->hideGui = (show == 0);
	}
}

EMSCRIPTEN_KEEPALIVE
double rbx_perf(int metric)
{
	switch (metric) {
	case 0:
		return g_perfStepMs;
	case 1:
		return g_perfRenderMs;
	case 2:
		return g_perfFlipMs;
	case 3:
		return g_perfStepsPerFrame;
	default:
		return 0.0;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_verb_state(const char* name)
{
	if (!name || !g_state) {
		return 0;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::Verb* verb = findVerb(g_state->dataModel.get(), name);
		if (!verb) {
			return 0;
		}
		int mask = verb->isEnabled() ? 3 : 1;
		if (verb->isChecked()) {
			mask |= 4;
		}
		return mask;
	}
	catch (...) {
		return 0;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_do_verb(const char* name)
{
	if (!name || !g_state) {
		return 0;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::Verb* verb = findVerb(g_state->dataModel.get(), name);
		if (!verb || !verb->isEnabled()) {
			return 0;
		}
		verb->doIt(g_state->dataModel.get());
		return 1;
	}
	catch (const std::exception& e) {
		logError("rbx_do_verb", e);
		return 0;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_width()
{
	return g_state ? g_state->width : 0;
}

EMSCRIPTEN_KEEPALIVE
int rbx_height()
{
	return g_state ? g_state->height : 0;
}

EMSCRIPTEN_KEEPALIVE
int rbx_run_lua(const char* source, const char* chunkName)
{
	if (!g_state || !source) {
		return -1;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::ScriptContext* sc = g_state->dataModel->create<RBX::ScriptContext>();
		sc->executeInNewThread(
			RBX::Security::TrustedWebService, source, (chunkName && chunkName[0] != '\0') ? chunkName : "script"
		);
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_run_lua", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_load_place(const char* path)
{
	if (!g_state || !path) {
		return -1;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		g_state->dataModel->loadContent(RBX::ContentId::fromFile(path));
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_load_place", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_set_running(int running)
{
	if (!g_state) {
		return -1;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::RunService* rs = g_state->dataModel->create<RBX::RunService>();
		if (running) {
			rs->run();
			g_state->nextStepTime = nowSeconds();
		}
		else {
			rs->pause();
		}
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_set_running", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_is_running()
{
	if (!g_state) {
		return 0;
	}
	RBX::DataModel::Lock lock(g_state->dataModel);
	RBX::RunService* rs = g_state->dataModel->find<RBX::RunService>();
	return (rs && rs->isRunState()) ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE
int rbx_play_solo()
{
	if (!g_state) {
		return -1;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::Security::Impersonator impersonate(RBX::Security::TrustedWebService);

		RBX::Network::Players* players = g_state->dataModel->create<RBX::Network::Players>();
		RBX::Network::Player* player = players->getLocalPlayer();
		if (!player) {
			players->createLocalPlayer(0);
			player = players->getLocalPlayer();
		}
		if (player) {
			player->loadCharacter();
		}

		RBX::RunService* rs = g_state->dataModel->create<RBX::RunService>();
		if (!rs->isRunState()) {
			rs->run();
			g_state->nextStepTime = nowSeconds();
		}
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_play_solo", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_mouse(int eventType, int x, int y)
{
	if (!g_state) {
		return;
	}
	g_state->input.mousePos = G3D::Vector2(static_cast<float>(x), static_cast<float>(y));
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::UIEvent ev(
			&g_state->input,
			static_cast<RBX::UIEvent::EventType>(eventType),
			G3D::Vector2int16(static_cast<G3D::int16>(x), static_cast<G3D::int16>(y)),
			G3D::Vector2int16(static_cast<G3D::int16>(g_state->width), static_cast<G3D::int16>(g_state->height))
		);
		g_state->dataModel->processGui(ev);
	}
	catch (...) {
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_mouse_delta(int dx, int dy)
{
	if (!g_state) {
		return;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		if (RBX::Workspace* ws = g_state->dataModel->getWorkspace()) {
			if (RBX::Camera* cam = ws->getCamera()) {
				cam->tiltRadians(static_cast<float>(dy) * -0.005236f);
				cam->panRadians(static_cast<float>(dx) * -0.006981f);
			}
		}
		RBX::UIEvent ev(
			&g_state->input,
			RBX::UIEvent::MOUSE_DELTA,
			G3D::Vector2int16(
				static_cast<G3D::int16>(g_state->input.mousePos.x), static_cast<G3D::int16>(g_state->input.mousePos.y)
			),
			G3D::Vector2int16(static_cast<G3D::int16>(g_state->width), static_cast<G3D::int16>(g_state->height))
		);
		ev.mouseDelta = G3D::Vector2int16(static_cast<G3D::int16>(dx), static_cast<G3D::int16>(dy));
		g_state->dataModel->processGui(ev);
	}
	catch (...) {
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_key(int keyCode, int down, int modCode)
{
	if (!g_state) {
		return;
	}
	g_state->input.setKeyState(static_cast<SDLKey>(keyCode), down != 0);
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::UIEvent ev(
			&g_state->input,
			down ? RBX::UIEvent::KEY_DOWN : RBX::UIEvent::KEY_UP,
			static_cast<SDLKey>(keyCode),
			static_cast<SDLMod>(modCode)
		);
		g_state->dataModel->processGui(ev);
	}
	catch (...) {
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_step_headless(double maxBudgetMs)
{
	if (!g_state || !g_state->dataModel) {
		return -1;
	}
	try {
		const double t0 = emscripten_get_now();
		rbx_wasm_net_pump_all();

		RBX::RunService* runService = g_state->dataModel->find<RBX::RunService>();
		const bool clientPresent = RBX::Network::Client::clientIsPresent(g_state->dataModel.get(), false);
		const bool serverPresent = RBX::Network::Server::serverIsPresent(g_state->dataModel.get(), false);
		int stepped = 0;
		if (runService && (runService->isRunState() || clientPresent || serverPresent)) {
			const double budget = (maxBudgetMs > 1.0) ? maxBudgetMs : 18.0;
			for (int i = 0; i < 4; ++i) {
				const double now = nowSeconds();
				if (now < g_state->nextStepTime) {
					break;
				}
				if (now - g_state->nextStepTime > 0.16) {
					g_state->nextStepTime = now;
				}
				if (i > 0 && (emscripten_get_now() - t0) > budget) {
					g_state->nextStepTime = now;
					break;
				}
				if (!runService->stepOne(g_state->dataModel, g_state->nextStepTime)) {
					break;
				}
				g_state->nextStepTime += static_cast<double>(runService->getPeriod());
				++g_state->totalSteps;
				++stepped;
			}
			rbx_wasm_net_pump_all();
		}
		else {
			g_state->nextStepTime = nowSeconds();
		}
		return stepped;
	}
	catch (const std::exception& e) {
		logError("rbx_step_headless", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
void rbx_net_set_ip(const char* ip)
{
	rbx_wasm_net_set_local_ip(ip);
}

EMSCRIPTEN_KEEPALIVE
void rbx_net_push(std::uint32_t srcBinaryAddr, int srcPort, int dstPort, const std::uint8_t* data, int len)
{
	rbx_wasm_net_enqueue(
		srcBinaryAddr,
		static_cast<unsigned short>(srcPort & 0xffff),
		static_cast<unsigned short>(dstPort & 0xffff),
		data,
		len
	);
}

EMSCRIPTEN_KEEPALIVE
void rbx_net_poll()
{
	rbx_wasm_net_pump_all();
}

EMSCRIPTEN_KEEPALIVE
int rbx_chat(const char* message)
{
	if (!g_state || !g_state->dataModel || !message || message[0] == '\0') {
		return -1;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::Security::Impersonator impersonate(RBX::Security::TrustedWebService);
		RBX::Network::Players* players = g_state->dataModel->find<RBX::Network::Players>();
		if (!players || !players->getLocalPlayer()) {
			return -1;
		}
		players->chat(std::string(message));
		rbx_wasm_net_pump_all();
		return 0;
	}
	catch (const std::exception& e) {
		logError("rbx_chat", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_net_drop_peer(const char* ipv4)
{
	if (!g_state || !g_state->dataModel || !ipv4 || !ipv4[0]) {
		return 0;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		RBX::Security::Impersonator impersonate(RBX::Security::TrustedWebService);
		RBX::Network::Server* server = g_state->dataModel->find<RBX::Network::Server>();
		if (!server || !server->getChildren()) {
			return 0;
		}
		const std::string target(ipv4);
		const std::string prefix = target + ":";
		std::vector<std::shared_ptr<RBX::Network::Replicator>> toClose;
		for (const auto& child : *server->getChildren()) {
			if (auto* rep = dynamic_cast<RBX::Network::Replicator*>(child.get())) {
				const std::string& nm = rep->getName();
				if (nm == target || nm.compare(0, prefix.size(), prefix) == 0) {
					toClose.push_back(std::static_pointer_cast<RBX::Network::Replicator>(child));
				}
			}
		}
		for (const auto& rep : toClose) {
			rep->closeConnection();
		}
		return static_cast<int>(toClose.size());
	}
	catch (const std::exception& e) {
		logError("rbx_net_drop_peer", e);
		return -1;
	}
}

EMSCRIPTEN_KEEPALIVE
int rbx_get_player_count()
{
	if (!g_state || !g_state->dataModel) {
		return 0;
	}
	try {
		RBX::DataModel::Lock lock(g_state->dataModel);
		if (RBX::Network::Players* players = g_state->dataModel->find<RBX::Network::Players>()) {
			return players->numPlayers();
		}
		return 0;
	}
	catch (...) {
		return 0;
	}
}

} // extern "C"

// Explicit template instantiations ensuring all creatable Instance/Service factories register at startup
// (mirrors Client/qt/FactoryRegistration.cpp and WebService/WebService.cpp in OpenRBX 4c44c24).
template void RBX::Name::callDoDeclare<RBX::Soundscape::sSoundService>();
template const RBX::Name& RBX::Name::doDeclare<RBX::Soundscape::sSoundService>();
template void RBX::Name::callDoDeclare<RBX::Soundscape::sSoundChannel>();
template const RBX::Name& RBX::Name::doDeclare<RBX::Soundscape::sSoundChannel>();

template const RBX::FactoryProduct<RBX::ModelInstance, RBX::PVInstance, RBX::sModel>::Creator
	RBX::FactoryProduct<RBX::ModelInstance, RBX::PVInstance, RBX::sModel>::creator;
template const RBX::FactoryProduct<RBX::Selection, RBX::Instance, RBX::sSelection>::Creator
	RBX::FactoryProduct<RBX::Selection, RBX::Instance, RBX::sSelection>::creator;
template const RBX::FactoryProduct<RBX::RunService, RBX::Instance, RBX::sRunService>::Creator
	RBX::FactoryProduct<RBX::RunService, RBX::Instance, RBX::sRunService>::creator;
template const RBX::FactoryProduct<RBX::ScriptContext, RBX::Instance, RBX::sScriptContext>::Creator
	RBX::FactoryProduct<RBX::ScriptContext, RBX::Instance, RBX::sScriptContext>::creator;
template const RBX::FactoryProduct<RBX::Script, RBX::Instance, RBX::sScript>::Creator
	RBX::FactoryProduct<RBX::Script, RBX::Instance, RBX::sScript>::creator;
template const RBX::FactoryProduct<RBX::LocalScript, RBX::Script, RBX::sLocalScript>::Creator
	RBX::FactoryProduct<RBX::LocalScript, RBX::Script, RBX::sLocalScript>::creator;
template const RBX::FactoryProduct<RBX::DebugSettings, RBX::GlobalSettings::Item, RBX::sDebugSettings>::Creator
	RBX::FactoryProduct<RBX::DebugSettings, RBX::GlobalSettings::Item, RBX::sDebugSettings>::creator;
template const RBX::FactoryProduct<RBX::GameSettings, RBX::GlobalSettings::Item, RBX::sGameSettings>::Creator
	RBX::FactoryProduct<RBX::GameSettings, RBX::GlobalSettings::Item, RBX::sGameSettings>::creator;
template const RBX::FactoryProduct<RBX::Team, RBX::Instance, RBX::sTeam>::Creator
	RBX::FactoryProduct<RBX::Team, RBX::Instance, RBX::sTeam>::creator;
template const RBX::FactoryProduct<RBX::Network::Player, RBX::Instance, RBX::Network::sPlayer>::Creator
	RBX::FactoryProduct<RBX::Network::Player, RBX::Instance, RBX::Network::sPlayer>::creator;
template const RBX::FactoryProduct<RBX::Decal, RBX::FaceInstance, RBX::sDecal>::Creator
	RBX::FactoryProduct<RBX::Decal, RBX::FaceInstance, RBX::sDecal>::creator;
template const RBX::FactoryProduct<RBX::Texture, RBX::Decal, RBX::sTexture>::Creator
	RBX::FactoryProduct<RBX::Texture, RBX::Decal, RBX::sTexture>::creator;
template const RBX::FactoryProduct<RBX::PartInstance, RBX::PVInstance, RBX::sPart>::Creator
	RBX::FactoryProduct<RBX::PartInstance, RBX::PVInstance, RBX::sPart>::creator;
template const RBX::FactoryProduct<RBX::SpecialShape, RBX::Instance, RBX::sSpecialShape>::Creator
	RBX::FactoryProduct<RBX::SpecialShape, RBX::Instance, RBX::sSpecialShape>::creator;
template const RBX::FactoryProduct<RBX::Accoutrement, RBX::Instance, RBX::sAccoutrement>::Creator
	RBX::FactoryProduct<RBX::Accoutrement, RBX::Instance, RBX::sAccoutrement>::creator;
template const RBX::FactoryProduct<RBX::Hat, RBX::Accoutrement, RBX::sHat>::Creator
	RBX::FactoryProduct<RBX::Hat, RBX::Accoutrement, RBX::sHat>::creator;
template const RBX::FactoryProduct<RBX::Soundscape::SoundChannel, RBX::Instance, RBX::Soundscape::sSoundChannel>::
	Creator RBX::FactoryProduct<RBX::Soundscape::SoundChannel, RBX::Instance, RBX::Soundscape::sSoundChannel>::creator;
template const RBX::FactoryProduct<RBX::Soundscape::SoundService, RBX::Instance, RBX::Soundscape::sSoundService>::
	Creator RBX::FactoryProduct<RBX::Soundscape::SoundService, RBX::Instance, RBX::Soundscape::sSoundService>::creator;
template const RBX::FactoryProduct<RBX::Camera, RBX::Instance, RBX::sCamera>::Creator
	RBX::FactoryProduct<RBX::Camera, RBX::Instance, RBX::sCamera>::creator;
template const RBX::FactoryProduct<RBX::ControllerService, RBX::Instance, RBX::sControllerService>::Creator
	RBX::FactoryProduct<RBX::ControllerService, RBX::Instance, RBX::sControllerService>::creator;
template const RBX::FactoryProduct<RBX::Visit, RBX::Instance, RBX::sVisit>::Creator
	RBX::FactoryProduct<RBX::Visit, RBX::Instance, RBX::sVisit>::creator;
template RBX::Soundscape::SoundService* RBX::ServiceProvider::create<RBX::Soundscape::SoundService>() const;
