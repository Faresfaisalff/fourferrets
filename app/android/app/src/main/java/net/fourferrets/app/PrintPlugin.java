package net.fourferrets.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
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

import androidx.core.content.FileProvider;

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
     * Open a file (a booking's passport page or photo) in another app on the phone (a viewer, from where staff can
     * print or send it). data = the file in base64. It is written only to the app's own temporary folder, never to
     * Downloads: no copy stays on the phone after the server deletes the paper. Older copies there are removed
     * each time, and all of them when the app starts (MainActivity).
     */
    @PluginMethod
    public void open(PluginCall call) {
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
            File dir = papersDir(getContext());
            clearPapers(getContext(), 60 * 60 * 1000L);   // older than an hour: no longer open in a viewer
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("Could not make the folder");
            File file = new File(dir, name);
            try (OutputStream out = new FileOutputStream(file)) { out.write(Base64.decode(data, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // the phone's chooser lists the apps that can open it (and says so when none can)
            getActivity().startActivity(Intent.createChooser(view, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open the file", e);
        }
    }

    static File papersDir(Context context) { return new File(context.getCacheDir(), "papers"); }

    /** Delete the temporary paper copies older than maxAgeMs (0: all of them). */
    static void clearPapers(Context context, long maxAgeMs) {
        File[] files = papersDir(context).listFiles();
        if (files == null) return;
        long now = System.currentTimeMillis();
        for (File f : files) if (maxAgeMs == 0 || now - f.lastModified() > maxAgeMs) f.delete();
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
