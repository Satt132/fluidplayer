package pl.fluidplayer.mobile;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Base64;

/** Usługa pierwszoplanowa typu mediaPlayback: trzyma proces przy życiu, pokazuje powiadomienie i obsługuje przyciski. */
public class MediaService extends Service {

    static class State {
        String title = "";
        String artist = "";
        String art = "";
        boolean playing;
        long posMs;
        long durMs;
    }

    static final String CHANNEL = "fp_playback";
    static final int NOTIF_ID = 4711;
    static final String A_PLAY = "pl.fluidplayer.mobile.PLAY";
    static final String A_PAUSE = "pl.fluidplayer.mobile.PAUSE";
    static final String A_NEXT = "pl.fluidplayer.mobile.NEXT";
    static final String A_PREV = "pl.fluidplayer.mobile.PREV";
    static final String A_UPDATE = "pl.fluidplayer.mobile.UPDATE";
    static final String A_STOP = "pl.fluidplayer.mobile.STOP";
    private static final long IDLE_STOP_MS = 20 * 60 * 1000L;

    private static volatile State pending = new State();
    private static volatile String artKey = "";
    private static volatile Bitmap artBmp = null;

    private MediaSession session;
    private boolean foreground = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable idleStop = new Runnable() {
        @Override
        public void run() {
            stopSelf();
        }
    };

    static void push(Context ctx, State s) {
        pending = s;
        Intent i = new Intent(ctx, MediaService.class).setAction(A_UPDATE);
        try {
            ctx.startForegroundService(i);
        } catch (Exception e) {
            // aplikacja w tle bez uprawnienia do startu usługi: pomijamy (odtwarzanie i tak trwa w WebView)
        }
    }

    static void halt(Context ctx) {
        try {
            ctx.startService(new Intent(ctx, MediaService.class).setAction(A_STOP));
        } catch (Exception e) {
            // brak działającej usługi
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Odtwarzanie", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        ch.setSound(null, null);
        nm.createNotificationChannel(ch);
        session = new MediaSession(this, "FluidPlayer");
        session.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                FpMediaPlugin.emit("play", 0);
            }

            @Override
            public void onPause() {
                FpMediaPlugin.emit("pause", 0);
            }

            @Override
            public void onSkipToNext() {
                FpMediaPlugin.emit("next", 0);
            }

            @Override
            public void onSkipToPrevious() {
                FpMediaPlugin.emit("prev", 0);
            }

            @Override
            public void onSeekTo(long pos) {
                FpMediaPlugin.emit("seek", pos / 1000.0);
            }
        });
        session.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (A_STOP.equals(a)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (A_PLAY.equals(a)) FpMediaPlugin.emit("play", 0);
        else if (A_PAUSE.equals(a)) FpMediaPlugin.emit("pause", 0);
        else if (A_NEXT.equals(a)) FpMediaPlugin.emit("next", 0);
        else if (A_PREV.equals(a)) FpMediaPlugin.emit("prev", 0);
        State s = pending;
        try {
            render(s);
        } catch (Exception e) {
            fallbackForeground();
        }
        handler.removeCallbacks(idleStop);
        if (!s.playing) handler.postDelayed(idleStop, IDLE_STOP_MS);
        return START_NOT_STICKY;
    }

    /** Gdy pełne powiadomienie się nie uda, i tak trzeba wejść na pierwszy plan (inaczej system przerwie aplikację). */
    private void fallbackForeground() {
        try {
            Notification n = new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_stat_player).setContentTitle("FluidPlayer").build();
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTIF_ID, n);
            foreground = true;
        } catch (Exception e) {
            stopSelf();
        }
    }

    private PendingIntent act(String action, int code) {
        Intent i = new Intent(this, MediaService.class).setAction(action);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification.Action action(int icon, String label, String act, int code) {
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, act(act, code)).build();
    }

    private void render(State s) {
        if (!s.art.equals(artKey)) {
            artKey = s.art;
            artBmp = null;
            if (!s.art.isEmpty()) {
                try {
                    byte[] raw = Base64.decode(s.art, Base64.DEFAULT);
                    artBmp = BitmapFactory.decodeByteArray(raw, 0, raw.length);
                } catch (Exception e) {
                    artBmp = null;
                }
            }
        }
        MediaMetadata.Builder mb = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, s.title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, s.artist)
            .putLong(MediaMetadata.METADATA_KEY_DURATION, s.durMs);
        if (artBmp != null) mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artBmp);
        session.setMetadata(mb.build());
        long acts = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO;
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(acts)
            .setState(s.playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, s.posMs, s.playing ? 1f : 0f)
            .build());

        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent content = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_player)
            .setContentTitle(s.title.isEmpty() ? "FluidPlayer" : s.title)
            .setContentText(s.artist)
            .setContentIntent(content)
            .setOngoing(s.playing)
            .setShowWhen(false)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(action(android.R.drawable.ic_media_previous, "Poprzedni", A_PREV, 1))
            .addAction(s.playing ? action(android.R.drawable.ic_media_pause, "Pauza", A_PAUSE, 2) : action(android.R.drawable.ic_media_play, "Odtwarzaj", A_PLAY, 3))
            .addAction(action(android.R.drawable.ic_media_next, "Następny", A_NEXT, 4))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        if (artBmp != null) nb.setLargeIcon(artBmp);
        Notification n = nb.build();
        try {
            if (!foreground) {
                if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                else startForeground(NOTIF_ID, n);
                foreground = true;
            } else {
                ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTIF_ID, n);
            }
        } catch (Exception e) {
            // system nie pozwolił wejść na pierwszy plan: zostaje samo powiadomienie
            try {
                ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTIF_ID, n);
            } catch (Exception ignored) {
                // brak zgody na powiadomienia
            }
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // użytkownik zamknął aplikację z listy ostatnich: kończymy usługę i powiadomienie
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(idleStop);
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        foreground = false;
        super.onDestroy();
    }
}
