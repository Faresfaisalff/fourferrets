package net.fourferrets.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Printing inside the app. Android's app browser ignores window.print(), so the dashboard calls
 * FFPrint.print(): the page as it is now (the print styles show only the paper being printed) goes to
 * Android's print screen, where staff pick a printer or "Save as PDF".
 * The call answers once the person has printed or cancelled, so the page keeps the paper until then.
 */
@CapacitorPlugin(name = "FFPrint")
public class PrintPlugin extends Plugin {
    private static final long CHECK_EVERY_MS = 500;
    private static final long GIVE_UP_AFTER_MS = 10 * 60 * 1000;

    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name", "Four Ferrets");
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                // The app's browser is cream (capacitor.config.js backgroundColor) and Android prints the paper's
                // margins in that colour: white while printing, cream again afterwards.
                webView.setBackgroundColor(Color.WHITE);
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(name);
                // A4 to start with (the paper used in Egypt); staff can still pick another size on the print screen.
                PrintAttributes a4 = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
                PrintJob job = manager.print(name, adapter, a4);
                waitFor(job, call, System.currentTimeMillis());
            } catch (Exception e) {
                restoreBackground();
                call.reject("Could not open printing", e);
            }
        });
    }

    /**
     * Save a file (a booking's passport page or photo) to the phone's Downloads/Four Ferrets folder: the app's browser
     * cannot save a download by itself. data = the file in base64. Android 10 and newer: the shared Downloads folder
     * (no permission needed); older phones: the app's own Downloads folder.
     */
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "file").replaceAll("[\\\\/:*?\"<>|]+", " ").trim();
        String mime = call.getString("mime", "");
        String data = call.getString("data");
        // only the paper types the site accepts; the extension comes from the type, never from the caller
        String ext = "image/jpeg".equals(mime) ? "jpg" : "image/png".equals(mime) ? "png"
                : "image/webp".equals(mime) ? "webp" : "application/pdf".equals(mime) ? "pdf" : null;
        name = name.replaceAll("\\.[A-Za-z0-9]{1,5}$", "").replaceAll("^[.\\s]+", "").trim();
        if (data == null || ext == null || name.isEmpty()) { call.reject("Not a paper file"); return; }
        name = name + "." + ext;
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            String where;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Four Ferrets");
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("Could not make the file");
                try (OutputStream out = resolver.openOutputStream(uri)) { out.write(bytes); }
                where = "Downloads/Four Ferrets";
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Four Ferrets");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("Could not make the folder");
                try (OutputStream out = new FileOutputStream(new File(dir, name))) { out.write(bytes); }
                where = dir.getAbsolutePath();
            }
            JSObject res = new JSObject();
            res.put("where", where);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Could not save the file", e);
        }
    }

    private void restoreBackground() {
        getActivity().runOnUiThread(() -> getBridge().getWebView().setBackgroundColor(Color.parseColor("#f3eee1")));
    }

    /** Answer when the print screen is closed: printed (queued, started or done), cancelled or failed. */
    private void waitFor(PrintJob job, PluginCall call, long started) {
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            String state = job.isCancelled() ? "cancelled" : job.isFailed() ? "failed"
                : (job.isQueued() || job.isStarted() || job.isCompleted() || job.isBlocked()) ? "printed" : null;
            if (state == null && System.currentTimeMillis() - started < GIVE_UP_AFTER_MS) { waitFor(job, call, started); return; }
            // Android writes the pages before a job is queued; two more seconds are a safety margin before the
            // page puts the paper away.
            final String result = state == null ? "unknown" : state;
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                restoreBackground();
                JSObject out = new JSObject();
                out.put("state", result);
                call.resolve(out);
            }, "printed".equals(result) ? 2000 : 0);
        }, CHECK_EVERY_MS);
    }
}
