package io.github.kaiquesandel.tigre.preview;

import android.app.Activity;
import android.content.Intent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

@CapacitorPlugin(name="TigreFiles")
public class TigreFiles extends Plugin {
    @PluginMethod public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("type","application/octet-stream"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name","Tigre.tigre"));
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode()!=Activity.RESULT_OK || data==null || data.getData()==null) {
            call.reject("Exportação cancelada.");
            return;
        }
        execute(() -> {
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(data.getData())) {
                if (stream == null) throw new java.io.IOException();
                stream.write(Base64.decode(call.getString("content"), Base64.DEFAULT));
            } catch (Exception e) {
                call.reject("Falha ao salvar o arquivo.");
                return;
            }
            call.resolve();
        });
    }
}
