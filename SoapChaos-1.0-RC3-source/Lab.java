package ru.andnetru.soapchaos.test;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
public final class Lab extends Activity {
 private WebView web;
 private ValueCallback<Uri[]> choose;
 private static final int PICK_LABEL=75;
 @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
  super.onActivityResult(requestCode,resultCode,data);
  if(requestCode!=PICK_LABEL||choose==null)return;
  Uri u=(resultCode==RESULT_OK&&data!=null)?data.getData():null;
  ValueCallback<Uri[]> pending=choose;choose=null;
  pending.onReceiveValue(u!=null&&"content".equals(u.getScheme())?new Uri[]{u}:null);
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  web=new WebView(this);
  setContentView(web);
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowContentAccess(true);
  s.setAllowFileAccess(false);
  s.setBlockNetworkLoads(true);
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,FileChooserParams params){
    if(choose!=null)choose.onReceiveValue(null);
    choose=result;
    Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);
    pick.addCategory(Intent.CATEGORY_OPENABLE);
    boolean audio=false;for(String item:params.getAcceptTypes())if(item.startsWith("audio/"))audio=true;
    boolean obj=false;for(String item:params.getAcceptTypes())if(item.contains("obj")||item.equals("*/*"))obj=true;
    pick.setType(obj?"*/*":audio?"audio/*":"image/*");
    if(!audio&&!obj)pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/png","image/jpeg","image/webp"});
    try{startActivityForResult(pick,PICK_LABEL);}catch(android.content.ActivityNotFoundException e){choose=null;result.onReceiveValue(null);}
    return true;
   }
  });
  web.setWebViewClient(new WebViewClient(){
    @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
  });
  try(java.io.InputStream raw=getAssets().open("game.bin")){
   java.io.DataInputStream src=new java.io.DataInputStream(raw);
   byte[] iv=new byte[12],buffer=new byte[8192]; src.readFully(iv);
   java.io.ByteArrayOutputStream data=new java.io.ByteArrayOutputStream();
   int n;while((n=src.read(buffer))!=-1)data.write(buffer,0,n);
   javax.crypto.Cipher cipher=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
   byte[] key=android.util.Base64.decode("KEY_TO_INSERT",android.util.Base64.DEFAULT);
   cipher.init(javax.crypto.Cipher.DECRYPT_MODE,new javax.crypto.spec.SecretKeySpec(key,"AES"),new javax.crypto.spec.GCMParameterSpec(128,iv));
   byte[] packed=cipher.doFinal(data.toByteArray());
   try(java.util.zip.GZIPInputStream stream=new java.util.zip.GZIPInputStream(new java.io.ByteArrayInputStream(packed))){
    data.reset();while((n=stream.read(buffer))!=-1)data.write(buffer,0,n);
    web.loadDataWithBaseURL("file:///android_asset/index.html",data.toString("UTF-8"),"text/html","UTF-8",null);
   }
  }catch(Exception err){web.loadData("<p>Soap &amp; Chaos: package error</p>","text/html","UTF-8");}
 }
 @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)getWindow().getDecorView().setSystemUiVisibility(5894);}
 @Override protected void onPause(){web.evaluateJavascript("if(playing){silenceLoops();saveGame()}",null);web.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();web.onResume();}
 @Override public void onBackPressed(){web.evaluateJavascript("goBack()",new ValueCallback<String>(){public void onReceiveValue(String v){if("\"exit\"".equals(v))finish();}});}
}



