cmake_minimum_required(VERSION 3.20)
project(wasmBloxDesktop LANGUAGES CXX)

option(WASMBLOX_DESKTOP_WARNINGS_AS_ERRORS "Treat compiler warnings as errors" OFF)

find_package(SDL2 CONFIG QUIET)
if(NOT TARGET SDL2::SDL2)
    find_package(SDL2 REQUIRED)
endif()

add_executable(wasmBloxDesktop
    src/main.cpp
)

target_compile_features(wasmBloxDesktop PRIVATE cxx_std_17)

if(TARGET SDL2::SDL2)
    target_link_libraries(wasmBloxDesktop PRIVATE SDL2::SDL2)
    if(TARGET SDL2::SDL2main)
        target_link_libraries(wasmBloxDesktop PRIVATE SDL2::SDL2main)
    endif()
else()
    target_include_directories(wasmBloxDesktop PRIVATE ${SDL2_INCLUDE_DIRS})
    target_link_libraries(wasmBloxDesktop PRIVATE ${SDL2_LIBRARIES})
endif()

if(MSVC)
    target_compile_options(wasmBloxDesktop PRIVATE /W4)
    if(WASMBLOX_DESKTOP_WARNINGS_AS_ERRORS)
        target_compile_options(wasmBloxDesktop PRIVATE /WX)
    endif()
else()
    target_compile_options(wasmBloxDesktop PRIVATE -Wall -Wextra -Wpedantic)
    if(WASMBLOX_DESKTOP_WARNINGS_AS_ERRORS)
        target_compile_options(wasmBloxDesktop PRIVATE -Werror)
    endif()
endif()

set_target_properties(wasmBloxDesktop PROPERTIES
    OUTPUT_NAME "WASMBLOX2007"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin"
)
