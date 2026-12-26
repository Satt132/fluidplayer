package pl.fluidplayer.mobile;

import android.Manifest;
import android.content.Context;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Most między stroną (odtwarzacz w WebView) a systemem: powiadomienie z przyciskami, ekran blokady i usługa pierwszoplanowa,
 * dzięki której Android nie zabija odtwarzania po wygaszeniu ekranu. Własny kod (bez zewnętrznych bibliotek multimediów).
 */
@CapacitorPlugin(
    name = "FpMedia",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class FpMediaPlugin extends Plugin {

    private static FpMediaPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
    }

    /** Wołane z usługi, gdy użytkownik naciśnie przycisk w powiadomieniu albo na słuchawkach. */
    static void emit(String action, double pos) {
        FpMediaPlugin p = instance;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        o.put("pos", pos);
        p.notifyListeners("action", o);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permissionDone");
        } else {
            call.resolve();
        }
    }

    @PermissionCallback
    private void permissionDone(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        MediaService.State s = new MediaService.State();
        s.title = call.getString("title", "");
        s.artist = call.getString("artist", "");
        s.art = call.getString("art", "");
        s.playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
        Double pos = call.getDouble("pos", 0.0);
        Double dur = call.getDouble("dur", 0.0);
        s.posMs = (long) ((pos == null ? 0 : pos) * 1000);
        s.durMs = (long) ((dur == null ? 0 : dur) * 1000);
        MediaService.push(ctx, s);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        MediaService.halt(getContext());
        call.resolve();
    }
}
