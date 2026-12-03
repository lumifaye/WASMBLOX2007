/**
 @file G3D/glheaders.h

 #includes the OpenGL headers

 @maintainer Morgan McGuire, matrix@graphics3d.com

 @created 2002-08-07
 @edited  2005-04-10

 Copyright 2002-2006, Morgan McGuire.
 All rights reserved.
*/

#ifndef G3D_GLHEADERS_H
#define G3D_GLHEADERS_H

#include "G3D/platform.h"
#if defined(G3D_WIN32) && ! defined(WIN32_LEAN_AND_MEAN)
#   define WIN32_LEAN_AND_MEAN
#endif

#include "../GL/gl.h"
#include "../GL/glext.h"

#ifdef G3D_WIN32
    #include "../GL/wglext.h"
#endif

#if defined(G3D_LINUX)
    #ifdef G3D_OSMESA
        #include <GL/osmesa.h>
    #else
        typedef struct __GLXcontextRec *GLXContext;
        extern "C" GLXContext glXGetCurrentContext(void);
        extern "C" void (*glXGetProcAddressARB(const GLubyte *procName))(void);
    #endif
#endif

#include "../GL/glext.h"

#ifdef G3D_OSX
#include <OpenGL/glu.h>
#include <OpenGL/OpenGL.h>
#else
#include <GL/glu.h>
#endif

// OpenGL extensions

// Rename G3D extension function-pointer globals so static link with Mesa glapi has no symbol-type conflict
#define glActiveStencilFaceEXT g3d_glActiveStencilFaceEXT
#define glActiveTextureARB g3d_glActiveTextureARB
#define glAlphaFragmentOp1ATI g3d_glAlphaFragmentOp1ATI
#define glAlphaFragmentOp2ATI g3d_glAlphaFragmentOp2ATI
#define glAlphaFragmentOp3ATI g3d_glAlphaFragmentOp3ATI
#define glAttachObjectARB g3d_glAttachObjectARB
#define glBeginFragmentShaderATI g3d_glBeginFragmentShaderATI
#define glBeginQueryARB g3d_glBeginQueryARB
#define glBindBufferARB g3d_glBindBufferARB
#define glBindFragmentShaderATI g3d_glBindFragmentShaderATI
#define glBindFramebufferEXT g3d_glBindFramebufferEXT
#define glBindProgramARB g3d_glBindProgramARB
#define glBindProgramNV g3d_glBindProgramNV
#define glBindRenderbufferEXT g3d_glBindRenderbufferEXT
#define glBlendEquationEXT g3d_glBlendEquationEXT
#define glBufferDataARB g3d_glBufferDataARB
#define glBufferSubDataARB g3d_glBufferSubDataARB
#define glCheckFramebufferStatusEXT g3d_glCheckFramebufferStatusEXT
#define glClientActiveTextureARB g3d_glClientActiveTextureARB
#define glColorFragmentOp1ATI g3d_glColorFragmentOp1ATI
#define glColorFragmentOp2ATI g3d_glColorFragmentOp2ATI
#define glColorFragmentOp3ATI g3d_glColorFragmentOp3ATI
#define glCombinerInputNV g3d_glCombinerInputNV
#define glCombinerOutputNV g3d_glCombinerOutputNV
#define glCombinerParameterfNV g3d_glCombinerParameterfNV
#define glCombinerParameterfvNV g3d_glCombinerParameterfvNV
#define glCombinerParameteriNV g3d_glCombinerParameteriNV
#define glCombinerParameterivNV g3d_glCombinerParameterivNV
#define glCombinerStageParameterfvNV g3d_glCombinerStageParameterfvNV
#define glCompileShaderARB g3d_glCompileShaderARB
#define glCompressedTexImage2DARB g3d_glCompressedTexImage2DARB
#define glCreateProgramObjectARB g3d_glCreateProgramObjectARB
#define glCreateShaderObjectARB g3d_glCreateShaderObjectARB
#define glDeleteBuffersARB g3d_glDeleteBuffersARB
#define glDeleteFencesNV g3d_glDeleteFencesNV
#define glDeleteFragmentShaderATI g3d_glDeleteFragmentShaderATI
#define glDeleteFramebuffersEXT g3d_glDeleteFramebuffersEXT
#define glDeleteObjectARB g3d_glDeleteObjectARB
#define glDeleteProgramsARB g3d_glDeleteProgramsARB
#define glDeleteProgramsNV g3d_glDeleteProgramsNV
#define glDeleteQueriesARB g3d_glDeleteQueriesARB
#define glDeleteRenderbuffersEXT g3d_glDeleteRenderbuffersEXT
#define glDepthBoundsEXT g3d_glDepthBoundsEXT
#define glDetachObjectARB g3d_glDetachObjectARB
#define glDisableVertexAttribArrayARB g3d_glDisableVertexAttribArrayARB
#define glDrawBuffersARB g3d_glDrawBuffersARB
#define glDrawRangeElements g3d_glDrawRangeElements
#define glEnableVertexAttribArrayARB g3d_glEnableVertexAttribArrayARB
#define glEndFragmentShaderATI g3d_glEndFragmentShaderATI
#define glEndQueryARB g3d_glEndQueryARB
#define glFinalCombinerInputNV g3d_glFinalCombinerInputNV
#define glFinishFenceNV g3d_glFinishFenceNV
#define glFlushVertexArrayRangeNV g3d_glFlushVertexArrayRangeNV
#define glFramebufferRenderbufferEXT g3d_glFramebufferRenderbufferEXT
#define glFramebufferTexture1DEXT g3d_glFramebufferTexture1DEXT
#define glFramebufferTexture2DEXT g3d_glFramebufferTexture2DEXT
#define glFramebufferTexture3DEXT g3d_glFramebufferTexture3DEXT
#define glGenBuffersARB g3d_glGenBuffersARB
#define glGenFencesNV g3d_glGenFencesNV
#define glGenFragmentShadersATI g3d_glGenFragmentShadersATI
#define glGenFramebuffersEXT g3d_glGenFramebuffersEXT
#define glGenProgramsARB g3d_glGenProgramsARB
#define glGenProgramsNV g3d_glGenProgramsNV
#define glGenQueriesARB g3d_glGenQueriesARB
#define glGenRenderbuffersEXT g3d_glGenRenderbuffersEXT
#define glGenerateMipmapEXT g3d_glGenerateMipmapEXT
#define glGetActiveUniformARB g3d_glGetActiveUniformARB
#define glGetAttribLocationARB g3d_glGetAttribLocationARB
#define glGetBufferParameterivARB g3d_glGetBufferParameterivARB
#define glGetBufferPointervARB g3d_glGetBufferPointervARB
#define glGetBufferSubDataARB g3d_glGetBufferSubDataARB
#define glGetCombinerInputParameterfvNV g3d_glGetCombinerInputParameterfvNV
#define glGetCombinerInputParameterivNV g3d_glGetCombinerInputParameterivNV
#define glGetCombinerOutputParameterfvNV g3d_glGetCombinerOutputParameterfvNV
#define glGetCombinerOutputParameterivNV g3d_glGetCombinerOutputParameterivNV
#define glGetCombinerStageParameterfvNV g3d_glGetCombinerStageParameterfvNV
#define glGetCompressedTexImageARB g3d_glGetCompressedTexImageARB
#define glGetFinalCombinerInputParameterfvNV g3d_glGetFinalCombinerInputParameterfvNV
#define glGetFinalCombinerInputParameterivNV g3d_glGetFinalCombinerInputParameterivNV
#define glGetFramebufferAttachmentParameterivEXT g3d_glGetFramebufferAttachmentParameterivEXT
#define glGetHandleARB g3d_glGetHandleARB
#define glGetInfoLogARB g3d_glGetInfoLogARB
#define glGetObjectParameterivARB g3d_glGetObjectParameterivARB
#define glGetProgramParameterdvNV g3d_glGetProgramParameterdvNV
#define glGetProgramParameterfvNV g3d_glGetProgramParameterfvNV
#define glGetQueryObjectivARB g3d_glGetQueryObjectivARB
#define glGetQueryObjectuivARB g3d_glGetQueryObjectuivARB
#define glGetQueryivARB g3d_glGetQueryivARB
#define glGetRenderbufferParameterivEXT g3d_glGetRenderbufferParameterivEXT
#define glGetUniformLocationARB g3d_glGetUniformLocationARB
#define glIsBufferARB g3d_glIsBufferARB
#define glIsFramebufferEXT g3d_glIsFramebufferEXT
#define glIsQueryARB g3d_glIsQueryARB
#define glIsRenderBufferEXT g3d_glIsRenderBufferEXT
#define glLinkProgramARB g3d_glLinkProgramARB
#define glLoadProgramNV g3d_glLoadProgramNV
#define glMapBufferARB g3d_glMapBufferARB
#define glMultiDrawArraysEXT g3d_glMultiDrawArraysEXT
#define glMultiDrawElementsEXT g3d_glMultiDrawElementsEXT
#define glMultiTexCoord1dARB g3d_glMultiTexCoord1dARB
#define glMultiTexCoord1fARB g3d_glMultiTexCoord1fARB
#define glMultiTexCoord2dvARB g3d_glMultiTexCoord2dvARB
#define glMultiTexCoord2fARB g3d_glMultiTexCoord2fARB
#define glMultiTexCoord2fvARB g3d_glMultiTexCoord2fvARB
#define glMultiTexCoord3dvARB g3d_glMultiTexCoord3dvARB
#define glMultiTexCoord3fvARB g3d_glMultiTexCoord3fvARB
#define glMultiTexCoord4dvARB g3d_glMultiTexCoord4dvARB
#define glMultiTexCoord4fvARB g3d_glMultiTexCoord4fvARB
#define glPassTexCoordATI g3d_glPassTexCoordATI
#define glPointParameterfARB g3d_glPointParameterfARB
#define glPointParameterfvARB g3d_glPointParameterfvARB
#define glProgramEnvParameter4dvARB g3d_glProgramEnvParameter4dvARB
#define glProgramEnvParameter4fARB g3d_glProgramEnvParameter4fARB
#define glProgramLocalParameter4dvARB g3d_glProgramLocalParameter4dvARB
#define glProgramLocalParameter4fARB g3d_glProgramLocalParameter4fARB
#define glProgramLocalParameter4fvARB g3d_glProgramLocalParameter4fvARB
#define glProgramParameter4fvNV g3d_glProgramParameter4fvNV
#define glProgramStringARB g3d_glProgramStringARB
#define glRenderbufferStorageEXT g3d_glRenderbufferStorageEXT
#define glSampleMapATI g3d_glSampleMapATI
#define glSetFenceNV g3d_glSetFenceNV
#define glSetFragmentShaderConstantATI g3d_glSetFragmentShaderConstantATI
#define glShaderSourceARB g3d_glShaderSourceARB
#define glStencilFuncSeparateATI g3d_glStencilFuncSeparateATI
#define glStencilOpSeparateATI g3d_glStencilOpSeparateATI
#define glTexImage3DEXT g3d_glTexImage3DEXT
#define glTrackMatrixNV g3d_glTrackMatrixNV
#define glUniform1fvARB g3d_glUniform1fvARB
#define glUniform1iARB g3d_glUniform1iARB
#define glUniform2fvARB g3d_glUniform2fvARB
#define glUniform2iARB g3d_glUniform2iARB
#define glUniform3fvARB g3d_glUniform3fvARB
#define glUniform3iARB g3d_glUniform3iARB
#define glUniform4fvARB g3d_glUniform4fvARB
#define glUniform4iARB g3d_glUniform4iARB
#define glUniformMatrix2fvARB g3d_glUniformMatrix2fvARB
#define glUniformMatrix3fvARB g3d_glUniformMatrix3fvARB
#define glUniformMatrix4fvARB g3d_glUniformMatrix4fvARB
#define glUnmapBufferARB g3d_glUnmapBufferARB
#define glUseProgramObjectARB g3d_glUseProgramObjectARB
#define glValidateProgramARB g3d_glValidateProgramARB
#define glVertexArrayRangeNV g3d_glVertexArrayRangeNV
#define glVertexAttribPointerARB g3d_glVertexAttribPointerARB



// OpenGL 1.2.1 and later define these as part of the static link; don't 
// define them.
#ifndef G3D_GL_ARB_multitexture_static
extern PFNGLMULTITEXCOORD2FARBPROC         glMultiTexCoord2fARB;

extern PFNGLMULTITEXCOORD1FARBPROC         glMultiTexCoord1fARB;
extern PFNGLMULTITEXCOORD1DARBPROC         glMultiTexCoord1dARB;

extern PFNGLMULTITEXCOORD2FVARBPROC        glMultiTexCoord2fvARB;
extern PFNGLMULTITEXCOORD2DVARBPROC        glMultiTexCoord2dvARB;

extern PFNGLMULTITEXCOORD3FVARBPROC        glMultiTexCoord3fvARB;
extern PFNGLMULTITEXCOORD3DVARBPROC        glMultiTexCoord3dvARB;

extern PFNGLMULTITEXCOORD4FVARBPROC        glMultiTexCoord4fvARB;
extern PFNGLMULTITEXCOORD4DVARBPROC        glMultiTexCoord4dvARB;
extern PFNGLACTIVETEXTUREARBPROC           glActiveTextureARB;
extern PFNGLCLIENTACTIVETEXTUREARBPROC     glClientActiveTextureARB;

#endif


extern PFNGLBLENDEQUATIONEXTPROC           glBlendEquationEXT;

extern PFNGLVERTEXARRAYRANGENVPROC         glVertexArrayRangeNV;
extern PFNGLFLUSHVERTEXARRAYRANGENVPROC    glFlushVertexArrayRangeNV;

extern PFNGLCOMPRESSEDTEXIMAGE2DARBPROC    glCompressedTexImage2DARB;
extern PFNGLGETCOMPRESSEDTEXIMAGEARBPROC   glGetCompressedTexImageARB;

extern PFNGLVERTEXATTRIBPOINTERARBPROC     glVertexAttribPointerARB;
extern PFNGLENABLEVERTEXATTRIBARRAYARBPROC glEnableVertexAttribArrayARB;
extern PFNGLDISABLEVERTEXATTRIBARRAYARBPROC glDisableVertexAttribArrayARB;

extern PFNGLPOINTPARAMETERFARBPROC         glPointParameterfARB;
extern PFNGLPOINTPARAMETERFVARBPROC        glPointParameterfvARB;

#ifdef G3D_WIN32
    typedef BOOL (APIENTRY * PFNWGLGLSWAPINTERVALEXTPROC) (GLint interval);
    typedef BOOL (WINAPI * PFNWGLCHOOSEPIXELFORMATARBPROC) (HDC hdc, const int *piAttribIList, const FLOAT *pfAttribFList, UINT nMaxFormats, int* piFormats, UINT* nNumFormats);
    extern PFNWGLGLSWAPINTERVALEXTPROC         wglSwapIntervalEXT;
    extern PFNWGLCHOOSEPIXELFORMATARBPROC      wglChoosePixelFormatARB;
    extern PFNWGLALLOCATEMEMORYNVPROC          wglAllocateMemoryNV;
    extern PFNWGLFREEMEMORYNVPROC              wglFreeMemoryNV;
#endif
extern PFNGLVERTEXARRAYRANGENVPROC         glVertexArrayRangeNV;

extern PFNGLMULTIDRAWARRAYSEXTPROC glMultiDrawArraysEXT;
extern PFNGLMULTIDRAWELEMENTSEXTPROC glMultiDrawElementsEXT;

  
#ifdef GL_NV_fence
extern PFNGLGENFENCESNVPROC				   glGenFencesNV;
extern PFNGLDELETEFENCESNVPROC			   glDeleteFencesNV;
extern PFNGLSETFENCENVPROC				   glSetFenceNV;
extern PFNGLFINISHFENCENVPROC			   glFinishFenceNV;
#endif


extern PFNGLGENPROGRAMSNVPROC              glGenProgramsNV;
extern PFNGLDELETEPROGRAMSNVPROC           glDeleteProgramsNV;
extern PFNGLBINDPROGRAMNVPROC              glBindProgramNV;
extern PFNGLLOADPROGRAMNVPROC              glLoadProgramNV;
extern PFNGLTRACKMATRIXNVPROC              glTrackMatrixNV;
extern PFNGLPROGRAMPARAMETER4FVNVPROC      glProgramParameter4fvNV;
extern PFNGLGETPROGRAMPARAMETERFVNVPROC    glGetProgramParameterfvNV;
extern PFNGLGETPROGRAMPARAMETERDVNVPROC    glGetProgramParameterdvNV;

extern PFNGLGENPROGRAMSARBPROC                     glGenProgramsARB;
extern PFNGLBINDPROGRAMARBPROC                     glBindProgramARB;
extern PFNGLDELETEPROGRAMSARBPROC                  glDeleteProgramsARB;
extern PFNGLPROGRAMSTRINGARBPROC                   glProgramStringARB;
extern PFNGLPROGRAMENVPARAMETER4FARBPROC           glProgramEnvParameter4fARB;
extern PFNGLPROGRAMLOCALPARAMETER4FARBPROC         glProgramLocalParameter4fARB;
extern PFNGLPROGRAMLOCALPARAMETER4FVARBPROC        glProgramLocalParameter4fvARB;
extern PFNGLPROGRAMENVPARAMETER4DVARBPROC          glProgramEnvParameter4dvARB;
extern PFNGLPROGRAMLOCALPARAMETER4DVARBPROC        glProgramLocalParameter4dvARB;

extern PFNGLCOMBINERPARAMETERFVNVPROC               glCombinerParameterfvNV;
extern PFNGLCOMBINERPARAMETERFNVPROC                glCombinerParameterfNV;
extern PFNGLCOMBINERPARAMETERIVNVPROC               glCombinerParameterivNV;
extern PFNGLCOMBINERPARAMETERINVPROC                glCombinerParameteriNV;
extern PFNGLCOMBINERINPUTNVPROC                     glCombinerInputNV;
extern PFNGLCOMBINEROUTPUTNVPROC                    glCombinerOutputNV;
extern PFNGLFINALCOMBINERINPUTNVPROC                glFinalCombinerInputNV;
extern PFNGLGETCOMBINERINPUTPARAMETERFVNVPROC       glGetCombinerInputParameterfvNV;
extern PFNGLGETCOMBINERINPUTPARAMETERIVNVPROC       glGetCombinerInputParameterivNV;
extern PFNGLGETCOMBINEROUTPUTPARAMETERFVNVPROC      glGetCombinerOutputParameterfvNV;
extern PFNGLGETCOMBINEROUTPUTPARAMETERIVNVPROC      glGetCombinerOutputParameterivNV;
extern PFNGLGETFINALCOMBINERINPUTPARAMETERFVNVPROC  glGetFinalCombinerInputParameterfvNV;
extern PFNGLGETFINALCOMBINERINPUTPARAMETERIVNVPROC  glGetFinalCombinerInputParameterivNV;
extern PFNGLCOMBINERSTAGEPARAMETERFVNVPROC          glCombinerStageParameterfvNV;
extern PFNGLGETCOMBINERSTAGEPARAMETERFVNVPROC       glGetCombinerStageParameterfvNV;

extern PFNGLACTIVESTENCILFACEEXTPROC                glActiveStencilFaceEXT;

#ifdef G3D_WIN32
    extern PFNWGLALLOCATEMEMORYNVPROC               wglAllocateMemoryNV;
    extern PFNWGLFREEMEMORYNVPROC                   wglFreeMemoryNV;
#endif

extern PFNGLBINDBUFFERARBPROC glBindBufferARB;
extern PFNGLDELETEBUFFERSARBPROC glDeleteBuffersARB;
extern PFNGLGENBUFFERSARBPROC glGenBuffersARB;
extern PFNGLISBUFFERARBPROC glIsBufferARB;
extern PFNGLBUFFERDATAARBPROC glBufferDataARB;
extern PFNGLBUFFERSUBDATAARBPROC glBufferSubDataARB;
extern PFNGLGETBUFFERSUBDATAARBPROC glGetBufferSubDataARB;
extern PFNGLMAPBUFFERARBPROC glMapBufferARB;
extern PFNGLUNMAPBUFFERARBPROC glUnmapBufferARB;
extern PFNGLGETBUFFERPARAMETERIVARBPROC glGetBufferParameterivARB;
extern PFNGLGETBUFFERPOINTERVARBPROC glGetBufferPointervARB;

extern PFNGLDRAWRANGEELEMENTSPROC glDrawRangeElements;


extern PFNGLDELETEOBJECTARBPROC glDeleteObjectARB;
extern PFNGLGETHANDLEARBPROC glGetHandleARB;
extern PFNGLDETACHOBJECTARBPROC glDetachObjectARB;
extern PFNGLCREATESHADEROBJECTARBPROC glCreateShaderObjectARB;
extern PFNGLSHADERSOURCEARBPROC glShaderSourceARB;
extern PFNGLCOMPILESHADERARBPROC glCompileShaderARB;
extern PFNGLCREATEPROGRAMOBJECTARBPROC glCreateProgramObjectARB;
extern PFNGLATTACHOBJECTARBPROC glAttachObjectARB;
extern PFNGLLINKPROGRAMARBPROC glLinkProgramARB;
extern PFNGLUSEPROGRAMOBJECTARBPROC glUseProgramObjectARB;
extern PFNGLVALIDATEPROGRAMARBPROC glValidateProgramARB;
extern PFNGLUNIFORM1FVARBPROC glUniform1fvARB;
extern PFNGLUNIFORM2FVARBPROC glUniform2fvARB;
extern PFNGLUNIFORM3FVARBPROC glUniform3fvARB;
extern PFNGLUNIFORM4FVARBPROC glUniform4fvARB;
extern PFNGLUNIFORM1IARBPROC glUniform1iARB;
extern PFNGLUNIFORM2IARBPROC glUniform2iARB;
extern PFNGLUNIFORM3IARBPROC glUniform3iARB;
extern PFNGLUNIFORM4IARBPROC glUniform4iARB;
extern PFNGLUNIFORMMATRIX2FVARBPROC glUniformMatrix2fvARB;
extern PFNGLUNIFORMMATRIX3FVARBPROC glUniformMatrix3fvARB;
extern PFNGLUNIFORMMATRIX4FVARBPROC glUniformMatrix4fvARB;
extern PFNGLGETINFOLOGARBPROC glGetInfoLogARB;
extern PFNGLGETUNIFORMLOCATIONARBPROC glGetUniformLocationARB;
extern PFNGLGETOBJECTPARAMETERIVARBPROC glGetObjectParameterivARB;
extern PFNGLGETACTIVEUNIFORMARBPROC glGetActiveUniformARB;
extern PFNGLGETATTRIBLOCATIONARB glGetAttribLocationARB;

extern PFNGLTEXIMAGE3DEXTPROC glTexImage3DEXT;

#ifdef G3D_WIN32

typedef BOOL (*PFNWGLENABLEGENLOCKI3D) (HDC hDCGL);
extern PFNWGLENABLEGENLOCKI3D wglEnableGenlockI3D;

#endif

// Occlusion query
extern PFNGLBEGINQUERYARBPROC glBeginQueryARB;
extern PFNGLDELETEQUERIESARBPROC glDeleteQueriesARB;
extern PFNGLENDQUERYARB glEndQueryARB;
extern PFNGLGENQUERIESARBPROC glGenQueriesARB;
extern PFNGLGETQUERYIVARBPROC glGetQueryivARB;
extern PFNGLGETQUERYOBJECTIVARBPROC glGetQueryObjectivARB;
extern PFNGLGETQUERYOBJECTUIVARBPROC glGetQueryObjectuivARB;
extern PFNGLISQUERYARBPROC glIsQueryARB;

extern PFNGLDELETEFRAGMENTSHADERATIPROC glDeleteFragmentShaderATI;
extern PFNGLGENFRAGMENTSHADERSATIPROC   glGenFragmentShadersATI;
extern PFNGLBINDFRAGMENTSHADERATIPROC   glBindFragmentShaderATI;
extern PFNGLBEGINFRAGMENTSHADERATIPROC  glBeginFragmentShaderATI;
extern PFNGLENDFRAGMENTSHADERATIPROC    glEndFragmentShaderATI;
extern PFNGLPASSTEXCOORDATIPROC         glPassTexCoordATI;
extern PFNGLSAMPLEMAPATIPROC            glSampleMapATI;
extern PFNGLSETFRAGMENTSHADERCONSTANTATIPROC glSetFragmentShaderConstantATI;
extern PFNGLCOLORFRAGMENTOP1ATIPROC glColorFragmentOp1ATI;
extern PPFNGLCOLORFRAGMENTOP2ATIPROC glColorFragmentOp2ATI;
extern PFNGLCOLORFRAGMENTOP3ATIPROC glColorFragmentOp3ATI;
extern PFNGLALPHAFRAGMENTOP1ATIPROC glAlphaFragmentOp1ATI;
extern PFNGLALPHAFRAGMENTOP2ATIPROC glAlphaFragmentOp2ATI;
extern PFNGLALPHAFRAGMENTOP3ATIPROC glAlphaFragmentOp3ATI;

// Frame buffer object
extern PFNGLISRENDERBUFFEREXTPROC glIsRenderBufferEXT;
extern PFNGLBINDRENDERBUFFEREXTPROC glBindRenderbufferEXT;
extern PFNGLDELETERENDERBUFFERSEXTPROC glDeleteRenderbuffersEXT;
extern PFNGLGENRENDERBUFFERSEXTPROC glGenRenderbuffersEXT;
extern PFNGLRENDERBUFFERSTORAGEEXTPROC glRenderbufferStorageEXT;
extern PFNGLGETRENDERBUFFERPARAMETERIVEXTPROC glGetRenderbufferParameterivEXT;
extern PFNGLISFRAMEBUFFEREXTPROC glIsFramebufferEXT;
extern PFNGLBINDFRAMEBUFFEREXTPROC glBindFramebufferEXT;
extern PFNGLDELETEFRAMEBUFFERSEXTPROC glDeleteFramebuffersEXT;
extern PFNGLGENFRAMEBUFFERSEXTPROC glGenFramebuffersEXT;
extern PFNGLCHECKFRAMEBUFFERSTATUSEXTPROC glCheckFramebufferStatusEXT;
extern PFNGLFRAMEBUFFERTEXTURE1DEXTPROC glFramebufferTexture1DEXT;
extern PFNGLFRAMEBUFFERTEXTURE2DEXTPROC glFramebufferTexture2DEXT;
extern PFNGLFRAMEBUFFERTEXTURE3DEXTPROC glFramebufferTexture3DEXT;
extern PFNGLFRAMEBUFFERRENDERBUFFEREXTPROC glFramebufferRenderbufferEXT;
extern PFNGLGETFRAMEBUFFERATTACHMENTPARAMETERIVEXTPROC glGetFramebufferAttachmentParameterivEXT;
extern PFNGLGENERATEMIPMAPEXTPROC glGenerateMipmapEXT;

// ATI separate stencil
extern PFNGLSTENCILFUNCSEPARATEATIPROC glStencilFuncSeparateATI;
extern PFNGLSTENCILOPSEPARATEATIPROC glStencilOpSeparateATI;

#if defined(G3D_OSX)
namespace G3D
{
    /* The OpenGL implementation on OS X has 
	   no built-in way of getting an extension
	   proc addresses.  The function that does
	   this is in the GLG3D library.  */
	void* NSGLGetProcAddress(const char *name);
}
#endif

#ifndef GL_CLAMP_TO_BORDER_SGIS
#define GL_CLAMP_TO_BORDER_SGIS           0x812D
#endif

#ifndef  GL_TEXTURE_BINDING_3D
#define  GL_TEXTURE_BINDING_3D   0x806A 
#endif


extern PFNGLDRAWBUFFERSARBPROC glDrawBuffersARB;

#ifdef G3D_WIN32

extern PFNWGLCREATEPBUFFEREXTPROC wglCreatePbufferEXT;
extern PFNWGLDESTROYPBUFFEREXTPROC wglDestroyPbufferEXT;

#endif


extern PFNGLDEPTHBOUNDSEXTPROC glDepthBoundsEXT;

#endif
