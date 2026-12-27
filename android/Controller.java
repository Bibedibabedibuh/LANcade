package de.lancade.handheld;

import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.WebView;
import java.util.Arrays;

final class Controller {
    // W3C standard layout, shared with the existing game bindings.
    private static final int[] KEYS = {
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B,
        KeyEvent.KEYCODE_BUTTON_X, KeyEvent.KEYCODE_BUTTON_Y,
        KeyEvent.KEYCODE_BUTTON_L1, KeyEvent.KEYCODE_BUTTON_R1,
        KeyEvent.KEYCODE_BUTTON_L2, KeyEvent.KEYCODE_BUTTON_R2,
        KeyEvent.KEYCODE_BUTTON_SELECT, KeyEvent.KEYCODE_BUTTON_START,
        KeyEvent.KEYCODE_BUTTON_THUMBL, KeyEvent.KEYCODE_BUTTON_THUMBR,
        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN,
        KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
        KeyEvent.KEYCODE_BUTTON_MODE
    };
    private final float[] keys = new float[KEYS.length], axes = new float[4];
    private final float[] analog = new float[KEYS.length];

    boolean key(WebView web, KeyEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_GAMEPAD) &&
            !e.isFromSource(InputDevice.SOURCE_DPAD)) return false;
        for (int i = 0; i < KEYS.length; i++) {
            if (KEYS[i] != e.getKeyCode()) continue;
            if (e.getRepeatCount() == 0) {
                keys[i] = e.getAction() == KeyEvent.ACTION_DOWN ? 1 : 0;
                send(web);
            }
            return true;
        }
        return false;
    }

    boolean motion(WebView web, MotionEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK)) return false;
        axes[0] = e.getAxisValue(MotionEvent.AXIS_X);
        axes[1] = e.getAxisValue(MotionEvent.AXIS_Y);
        axes[2] = e.getAxisValue(MotionEvent.AXIS_Z);
        axes[3] = e.getAxisValue(MotionEvent.AXIS_RZ);
        analog[6] = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
        analog[7] = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        float x = e.getAxisValue(MotionEvent.AXIS_HAT_X), y = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
        analog[12] = -y;
        analog[13] = y;
        analog[14] = -x;
        analog[15] = x;
        send(web);
        return true;
    }

    void reset(WebView web) {
        Arrays.fill(keys, 0);
        Arrays.fill(analog, 0);
        Arrays.fill(axes, 0);
        send(web);
    }

    private void send(WebView web) {
        float[] buttons = new float[KEYS.length];
        for (int i = 0; i < keys.length; i++) buttons[i] = Math.max(keys[i], analog[i]);
        web.evaluateJavascript("window.LANcadePad?.(" + Arrays.toString(buttons) + "," +
            Arrays.toString(axes) + ")", null);
    }
}
