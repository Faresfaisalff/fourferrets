package net.fourferrets.app;

import android.content.Context;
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
