package net.fourferrets.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PrintPlugin.class); // printing from the dashboard (receipts, contracts, login slips)
        super.onCreate(savedInstanceState);
        PrintPlugin.clearPapers(this, 0); // temporary copies of papers opened last time (PrintPlugin.open)
    }
}
