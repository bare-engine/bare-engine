
import { BareEngine } from './bareEngine';
import { Color, ExpandMode, Rapid, TextureFilterMode } from './libraries/rapid-render';
import { supportsWebGL } from './libraries/rapid-render/webgl/utils';
import { prepareSpriteTransform } from './rendering/transformSpriteRegion';
import { BareEvent, BareOptions, SceneClass } from './types/bareTypes';
import { globalEvents, Scene } from './globals';
import { Helper } from './utils/helper';
export { MakePath, MakePathForEntity } from "./globals";

var canvas = document.querySelector<HTMLCanvasElement>("canvas.canvas")!;
if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "canvas";
    document.body.appendChild(canvas);
}

function GetBareOptions(options?: BareOptions): BareOptions
{
    return { ...{
        antiAlias: true,
        premultipliedAlpha: true,
        gameObjectPoolSize: 50,
        freezeOnUnfocus: true,
        multiTouch: false,
        canvasOnlyInput: false,
        textureFilter: TextureFilterMode.LINEAR,
        editorButtonPosition: {x: 0, y: 0},
        showEditorButton: undefined,
        debugKeys: __DEV__ ? [
            {alt_e: () => bare.debug = !bare.debug},
            {alt_p: () => { bare.TogglePause(); }},
            {alt_r: () => bare.Restart()},
            {alt_l: () => bare.scene.GetLevelScene()?.level.Restart()},
            {alt_c: () => {bare.Restart({clearSaveData: true});}},
            {f2: () => bare.TogglePerfOverlay()},
        ] : undefined,
    }, ...options };
}

export function StartBare(gameClass: SceneClass, options?: BareOptions): Promise<Scene>
{
    // DEFAULTS + OVERRIDE OPTIONS
    options = GetBareOptions(options);

    if (__DEV__ && window.bare) {
        return bare.Restart({sceneClass: gameClass, bareOptions: options});
    }

    let resolveReady: (scene: Scene) => void;
    const ready = new Promise<Scene>(resolve => { resolveReady = resolve; });

    window.initialAssetsReady = (assets:any[] = []) => {
        const doesSupportWebGL = supportsWebGL(canvas);
        if (doesSupportWebGL)
        {
            if (options.gameObjectPoolSize !== undefined)
                BareEngine.gameObjectPoolSize = options.gameObjectPoolSize;

            // START RAPID
            let rapid = new Rapid({
                canvas: canvas,
                textureFilter: options.textureFilter,
                backgroundColor: Color.White,
                antialias: options.antiAlias,
                premultipliedAlpha: options.premultipliedAlpha,
                roundPixels: options.roundPixels,
                // IGNORE keeps the projection at 0..logicWidth / 0..logicHeight - ResizeCanvas does the fitting
                window: { scaleMode: options.scaleMode, expand: ExpandMode.IGNORE },
            });
                
            rapid.canvas.tabIndex = 0; // Make canvas focusable
            rapid.canvas.style.outline = 'none';

            document.addEventListener('click', (ev) => {
                if (window.bare?.IsOutsideCanvas(ev))
                    return;

                rapid.canvas.focus();
            });

            //document.body.appendChild(rapid.canvas);
            //rapid.canvas.style.display = "none"; // HIDE GAME, SHOWN AGAIN WHEN LOADED

            window.rapid = rapid;
            prepareSpriteTransform(rapid);

            // PREVENT TEXT SELECTION AND IOS MAGNIFIER
            var style = (rapid.canvas.style as any);
            style['-ms-content-zooming'] = 'none';
            style['-ms-touch-action'] = 'none';
            style['touch-action'] = 'none';
            style['-webkit-touch-callout'] = 'none';
            style['-webkit-user-select'] = 'none';
            style['-khtml-user-select'] = 'none';
            style['-moz-user-select'] = 'none';
            style['-ms-user-select'] = 'none';
            style['user-select'] = 'none';
            style['-webkit-tap-highlight-color'] = 'rgba(0, 0, 0, 0)';

            // PREVENT DEFAULT TOUCH BEHAVIORS
            rapid.canvas.addEventListener('touchstart', function(e) {
                rapid.canvas.focus();
                e.preventDefault();
            }, { passive: false });

            rapid.canvas.addEventListener('touchmove', function(e) {
                e.preventDefault();
            }, { passive: false });

            rapid.canvas.addEventListener('touchend', function(e) {
                e.preventDefault();
            }, { passive: false });

            // the whole page, so a swipe in the bars around a letterboxed canvas doesn't scroll or zoom.
            // canvasOnlyInput leaves that to the canvas listeners above
            var preventTouchDefault = (ev: TouchEvent) => {
                if (bare.canvasOnlyInput || bare.MouseIsOnEditor(ev as any))
                    return;

                if (ev.type === 'touchstart')
                    rapid.canvas.focus();

                ev.preventDefault();
            };

            document.addEventListener('touchstart', preventTouchDefault, { passive: false });
            document.addEventListener('touchmove', preventTouchDefault, { passive: false });
            document.addEventListener('touchend', preventTouchDefault, { passive: false });
            document.addEventListener('touchcancel', preventTouchDefault, { passive: false });
            
            // PREVENT SCROLLING WITH THE MOUSE WHEEL
            // (keys are prevented in KeyboardController)
            window.addEventListener('wheel', ev => {
                if (bare.IsOutsideCanvas(ev) || bare.MouseIsOnEditor(ev))
                    return;

                ev.preventDefault();
            }, { passive: false });

            // PREVENT DEFAULT RIGHT CLICK MENU
            document.addEventListener('contextmenu', (ev) =>{
                if (window.bare?.IsOutsideCanvas(ev))
                    return;

                ev.preventDefault();

                return false;
            }, false);

            // NOTHING ON THE GPU SURVIVES A LOST CONTEXT AND THE ENGINE CAN'T REBUILD IT, SO THE PAGE RELOADS. A BROWSER
            // OFTEN DROPS THE CONTEXT OF A HIDDEN TAB, SO IT WAITS UNTIL THE PLAYER IS BACK, AND THE GAME GETS A CHANCE
            // TO SAVE FIRST
            rapid.canvas.addEventListener('webglcontextlost', function(event) {
                event.preventDefault();
                globalEvents.emit(BareEvent.game_contextLost);

                const reloadIfVisible = () => {
                    if (document.visibilityState === 'visible')
                        window.location.reload();
                };
                reloadIfVisible();
                document.addEventListener('visibilitychange', reloadIfVisible);
            }, false);

            // HANDLE FOCUS FEEDBACK
            var updateFocus = () => {
                if (bare.levelEditorOpen)
                    return;

                // SENDS TO KEYBOARD CONTROLLER
                globalEvents.emit(BareEvent.game_focusChange, bare.hasFocus);//
                //bare.scene.SendEvent(BareEvent.game_focusChange, bare.hasFocus);
            };

            /*document.addEventListener('visibilitychange', function() {
                bare.hasFocus = !document.hidden;

                if (bare.hasFocus)
                    bareEngine.lastUpdateTimeRef = performance.now(); // TO PREVENT DELTA TIME FROM SHOOTING UP

                updateFocus();
            });*/

            // Additional window focus/blur events for better coverage
            /*window.addEventListener('focus', function() {
                bare.hasFocus = true;
                updateFocus();
            });

            window.addEventListener('blur', function() {
                bare.hasFocus = false;
                updateFocus();
            });*/

            // NO FOCUS EVENTS FOR MOBILE
            // SINCE SOMETIMES THEY FIRE ON MOBILE
            // ALSO NOT IN DEV BECAUSE BIT ANNOYING TO SEE THIS OVERLAY EVERY TIME
            if (!Helper.MobileAndTabletCheck() && !__DEV__)
            {
                // focus follows the canvas. with canvasOnlyInput it follows the window instead, so clicking into
                // html ui next to the canvas doesn't freeze the game
                var setFocus = (hasFocus: boolean, fromWindow: boolean) => {
                    if (fromWindow != bare.canvasOnlyInput)
                        return;

                    bare.hasFocus = hasFocus;
                    updateFocus();
                };

                rapid.canvas.addEventListener('focus', () => setFocus(true, false));
                rapid.canvas.addEventListener('blur', () => setFocus(false, false));
                window.addEventListener('focus', () => setFocus(true, true));
                window.addEventListener('blur', () => setFocus(false, true));
            }

            // START!
            var start = async () => {
                window.bare = new BareEngine();
                const scene = await window.bare.Init(gameClass, options);
                resolveReady(scene);
            };

            var testGetElementById = document.getElementById('editor-overlay');
            if (!testGetElementById)
            {
                // NEED TO WAIT FOR DOM CONTENT TO LOAD, SINCE BUNDLE JS LOADS ASYNC AND COULD GET HERE BEFORE DOM
                trace("WAITING ON DOM LOAD");
                document.addEventListener('DOMContentLoaded', start);
            }
            else
            {
                start();
            }
        }
        else
        {
            var el = document.getElementById("loading-text")!;
            document.getElementById("loading-progress")?.remove();
            el.innerHTML = "Can't play this game.<br>No support for WebGL.<br><br>Update your browser if possible.<br>Or try another one.";
            el.style.display = "block";
            el.style.opacity = "1";
            el.style.animationName = "none";
        }
    }

    if (window.initialAssets)
    {
        // IN CASE INITIAL ASSETS ARE ALREADY LOADED, TRIGGER RIGHT AWAY
        window.initialAssetsReady(window.initialAssets);
    }

    return ready;
}

