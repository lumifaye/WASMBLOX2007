#include <SDL.h>

#include <cstdlib>
#include <iostream>

namespace {

constexpr int kInitialWidth = 1280;
constexpr int kInitialHeight = 720;

bool run()
{
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS | SDL_INIT_GAMECONTROLLER) != 0) {
        std::cerr << "SDL_Init failed: " << SDL_GetError() << '\\n';
        return false;
    }

    SDL_Window* window = SDL_CreateWindow(
        "WASMBLOX2007",
        SDL_WINDOWPOS_CENTERED,
        SDL_WINDOWPOS_CENTERED,
        kInitialWidth,
        kInitialHeight,
        SDL_WINDOW_RESIZABLE | SDL_WINDOW_ALLOW_HIGHDPI
    );

    if (!window) {
        std::cerr << "SDL_CreateWindow failed: " << SDL_GetError() << '\\n';
        SDL_Quit();
        return false;
    }

    SDL_Renderer* renderer = SDL_CreateRenderer(
        window,
        -1,
        SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC
    );

    if (!renderer) {
        renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    }

    if (!renderer) {
        std::cerr << "SDL_CreateRenderer failed: " << SDL_GetError() << '\\n';
        SDL_DestroyWindow(window);
        SDL_Quit();
        return false;
    }

    std::cout << "WASMBLOX2007 desktop shell started. Engine integration is not wired yet.\\n";

    bool running = true;
    while (running) {
        SDL_Event event;
        while (SDL_PollEvent(&event)) {
            switch (event.type) {
            case SDL_QUIT:
                running = false;
                break;
            case SDL_KEYDOWN:
                if (event.key.keysym.sym == SDLK_ESCAPE &&
                    event.key.repeat == 0) {
                    running = false;
                }
                // TODO(desktop): forward key state to the native OpenRBX input adapter.
                break;
            case SDL_KEYUP:
            case SDL_MOUSEMOTION:
            case SDL_MOUSEBUTTONDOWN:
            case SDL_MOUSEBUTTONUP:
            case SDL_MOUSEWHEEL:
                // TODO(desktop): translate SDL events into the engine's UserInputBase API.
                break;
            case SDL_WINDOWEVENT:
                if (event.window.event == SDL_WINDOWEVENT_SIZE_CHANGED) {
                    // TODO(desktop): resize the engine render target and viewport.
                }
                break;
            default:
                break;
            }
        }

        // Placeholder frame until the native OpenRBX renderer is connected.
        SDL_SetRenderDrawColor(renderer, 18, 28, 44, 255);
        SDL_RenderClear(renderer);
        SDL_RenderPresent(renderer);
    }

    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return true;
}

} // namespace

int main()
{
    return run() ? EXIT_SUCCESS : EXIT_FAILURE;
}
