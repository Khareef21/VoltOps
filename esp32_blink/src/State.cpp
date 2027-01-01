#include "State.h"

RuntimeState& appState() {
    static RuntimeState state;
    return state;
}
