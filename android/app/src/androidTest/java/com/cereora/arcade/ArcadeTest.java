package com.cereora.arcade;

import android.net.Uri;
import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public class ArcadeTest {
    @Test public void routesOnlyUseTheGameAPI() {
        assertTrue(MainActivity.document(Uri.parse(MainActivity.START)));
        assertTrue(MainActivity.api(Uri.parse("https://cereora.com/api/me"), "GET", false));
        assertTrue(MainActivity.api(Uri.parse("https://cereora.com/api/draw"), "POST", false));
        assertFalse(MainActivity.api(Uri.parse("https://cereora.com/api/me"), "GET", true));
        assertFalse(MainActivity.api(Uri.parse("https://cereora.com/api/me"), "POST", false));
        for (String path : new String[]{"https://cereora.com/api/checkout", "https://cereora.com/api/portal",
                "https://cereora.com/api/pulse", "https://cereora.com/anima/", "http://cereora.com/api/login",
                "https://cereora.com.example.org/api/login", "https://cereora.com@other.example/api/login"}) {
            assertFalse(path, MainActivity.api(Uri.parse(path), "POST", false));
            assertFalse(path, MainActivity.document(Uri.parse(path)));
        }
    }

    static String eval(ActivityScenario<MainActivity> scene, String expression) throws Exception {
        ArrayBlockingQueue<String> reply = new ArrayBlockingQueue<>(1);
        scene.onActivity(a -> a.arcade.evaluateJavascript(expression,v -> reply.offer(String.valueOf(v))));
        return reply.poll(5, TimeUnit.SECONDS);
    }
    static void expect(ActivityScenario<MainActivity> scene, String expression) throws Exception {
        long end = SystemClock.elapsedRealtime()+20000;
        do {
            if ("true".equals(eval(scene, "!!("+expression+")"))) return;
            SystemClock.sleep(200);
        } while (SystemClock.elapsedRealtime()<end);
        fail(expression+" absent. Page: "+eval(scene,"document.body?.innerText.slice(0,280)"));
    }
    static void screen(ActivityScenario<MainActivity> scene, String name) throws Exception {
        // The DOM can update several frames before the emulator paints it.
        eval(scene,"window.captureReady=false;document.fonts.ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>window.captureReady=true)));void 0");
        expect(scene,"window.captureReady");
        java.util.concurrent.CountDownLatch drawn = new java.util.concurrent.CountDownLatch(1);
        scene.onActivity(a -> a.arcade.postVisualStateCallback(1L, new android.webkit.WebView.VisualStateCallback() {
            @Override public void onComplete(long requestId) {
                a.arcade.postOnAnimation(() -> a.arcade.postOnAnimation(drawn::countDown));
            }
        }));
        assertTrue("WebView did not draw "+name,drawn.await(25,TimeUnit.SECONDS));
        SystemClock.sleep(2800);
        android.app.Instrumentation instr = androidx.test.platform.app.InstrumentationRegistry.getInstrumentation();
        android.graphics.Bitmap image = instr.getUiAutomation().takeScreenshot();
        java.io.File dir = new java.io.File(instr.getTargetContext().getExternalFilesDir(null),"screens");
        assertTrue(dir.isDirectory() || dir.mkdirs());
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(dir,name+".png"))) {
            assertTrue(image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out));
        }
        image.recycle();
    }
    @Test public void playWithoutServer() throws Exception {
        try (ActivityScenario<MainActivity> scene = ActivityScenario.launch(MainActivity.class)) {
            expect(scene, "document.querySelector('.studio-feature .arc-play')");
            assertEquals("false",eval(scene,"!!document.querySelector('[data-install]')"));
            screen(scene,"04-arcade");
            eval(scene,"location.hash='/exercise/18'");
            expect(scene,"document.querySelector('[data-quick][data-start]')");
            eval(scene,"document.querySelector('[data-quick][data-start]').click()");
            expect(scene,"document.querySelector('.cipher-machine') && document.querySelectorAll('#responses [data-choice]').length===4");
            screen(scene,"01-symbol-cipher");
            scene.onActivity(a -> a.getOnBackPressedDispatcher().onBackPressed());
            expect(scene,"document.querySelector('[data-resume]')");
            eval(scene,"document.querySelector('[data-resume]').click()");
            expect(scene,"document.querySelector('[data-pause]')");
            for (String id : new String[]{"1","42"}) {
                eval(scene,"location.hash='/exercise/"+id+"'");
                expect(scene,"document.querySelector('[data-quick][data-start=\""+id+"\"]')");
                eval(scene,"document.querySelector('[data-quick][data-start]').click()");
                expect(scene,"document.querySelectorAll('#responses [data-choice]').length===4");
                expect(scene,id.equals("1")?"document.querySelector('#stim .bigstim')":"document.querySelector('.mass-board')");
                screen(scene,id.equals("1")?"02-chromatic-conflict":"03-orbital-balance");
            }
            eval(scene,"location.hash='/multiplayer'");
            expect(scene,"document.querySelectorAll('.mp-poster').length===6");
            screen(scene,"05-multiplayer");
            eval(scene,"location.hash='/account'");
            expect(scene,"document.querySelector('#android-privacy') && !!globalThis.CereoraSave");
            eval(scene,"location.hash='/membership'");
            expect(scene,"document.querySelector('[data-play-access]') && !document.querySelector('[data-payment],[data-interest]')");
        }
    }
}
