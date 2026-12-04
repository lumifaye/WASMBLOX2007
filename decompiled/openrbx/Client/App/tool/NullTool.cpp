#include "tool/NullTool.h"

#include "humanoid/Humanoid.h"
#include "network/Players.h"
#include "util/Name.h"
#include "util/NavKeys.h"
#include "util/UserInputBase.h"
#include "v8datamodel/ModelInstance.h"
#include "v8datamodel/UserController.h"
#include "v8datamodel/Workspace.h"
#include "v8tree/Service.h"

namespace RBX {

bool g_rbx_mobile_mode = false;

char sNullTool[] = "NullTool";

char sNewNullTool[] = "NewNullTool";

NewNullTool::~NewNullTool() = default;

void NewNullTool::onMouseIdle(const UIEvent& uiEvent)
{
	if (g_rbx_mobile_mode) {
		cursor = "ArrowCursor";
		hasWaypoint = false;
		return;
	}
	if (getPartByLocalCharacter(uiEvent, waypoint) && characterCanReach(waypoint)) {
		cursor = "ArrowCursor";
	}
	else {
		cursor = "ArrowFarCursor";
	}
}

void NewNullTool::onMouseHover(const UIEvent& uiEvent)
{
	if (g_rbx_mobile_mode) {
		cursor = "ArrowCursor";
		hasWaypoint = false;
		return;
	}
	if (getPartByLocalCharacter(uiEvent, waypoint) && characterCanReach(waypoint)) {
		cursor = "ArrowCursor";
		hasWaypoint = true;
	}
	else {
		cursor = "ArrowFarCursor";
		hasWaypoint = false;
	}
}

MouseCommand* NewNullTool::onMouseDown(const UIEvent& uiEvent)
{
	if (g_rbx_mobile_mode) {
		hasWaypoint = false;
		return this;
	}
	G3D::Vector3 hitPoint;
	PartInstance* part = getPartByLocalCharacter(uiEvent, hitPoint);
	if (part && characterCanReach(hitPoint)) {
		if (ModelInstance* character = Network::Players::findLocalCharacter(workspace)) {
			if (!character->contains(part)) {
				if (Humanoid* humanoid = Humanoid::modelIsCharacter(character)) {
					humanoid->moveTo(hitPoint, part);
				}
			}
		}
	}

	return this;
}

NullTool::NullTool(Workspace* workspace) : Named<MouseCommand, sNullTool>(workspace)
{
}

NewNullTool::NewNullTool(Workspace* workspace)
	: Named<MouseCommand, sNewNullTool>(workspace), cursor("ArrowCursor"), hasWaypoint(false)
{
}

void NewNullTool::render3dAdorn(Adorn* adorn)
{
	if (g_rbx_mobile_mode) {
		return;
	}
	if (hasWaypoint) {
		if (ControllerService* service = ServiceProvider::find<ControllerService>(workspace)) {
			NavKeys navKeys;
			service->getHardwareDevice()->getNavKeys(navKeys);
			if (!navKeys.navKeyDown()) {
				Humanoid::renderWaypoint(adorn, waypoint);
			}
		}
	}
}

} // namespace RBX

template const RBX::Name& RBX::Name::doDeclare<RBX::sNewNullTool>();
template void RBX::Name::callDoDeclare<RBX::sNewNullTool>();
