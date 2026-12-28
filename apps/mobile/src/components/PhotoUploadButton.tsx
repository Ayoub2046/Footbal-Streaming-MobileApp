import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { RADII } from '../theme/tokens';

interface PhotoUploadButtonProps {
  uploading: boolean;
  onImagePicked: (dataUrl: string) => void;
  onError?: (message: string) => void;
  label?: string;
}

const PICKER_HTML = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body {
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .btn {
    width: 100%;
    height: 44px;
    border-radius: 12px;
    background: linear-gradient(90deg, #7C3AED 0%, #2563EB 100%);
    color: #FFFFFF;
    font-size: 13px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
    border: 1px solid rgba(255,255,255,0.18);
  }
  .btn:active { opacity: 0.85; }
  input[type="file"] { display: none; }
  svg { width: 17px; height: 17px; fill: none; stroke: #FFFFFF; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
</head>
<body>
  <label class="btn" for="avatarFile">
    <svg viewBox="0 0 24 24">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
    <span id="btnLabel">Upload Photo from Gallery</span>
  </label>
  <input id="avatarFile" type="file" accept="image/*" />
  <script>
    const input = document.getElementById('avatarFile');
    const label = document.getElementById('btnLabel');

    function post(obj) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    }

    input.addEventListener('change', function(ev) {
      const file = ev.target && ev.target.files && ev.target.files[0];
      if (!file) return;
      label.textContent = 'Processing photo...';

      const reader = new FileReader();
      reader.onerror = function() {
        label.textContent = 'Upload Photo from Gallery';
        post({ type: 'error', message: 'Could not read the selected image.' });
      };
      reader.onload = function() {
        const img = new Image();
        img.onerror = function() {
          label.textContent = 'Upload Photo from Gallery';
          post({ type: 'error', message: 'Unsupported image format. Please choose a JPG or PNG photo.' });
        };
        img.onload = function() {
          try {
            // Center-crop and compress to 512x512 JPEG for crisp, fast uploads
            const size = 512;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            const minDim = Math.min(img.width, img.height);
            const sx = (img.width - minDim) / 2;
            const sy = (img.height - minDim) / 2;
            ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            label.textContent = 'Upload Photo from Gallery';
            input.value = '';
            post({ type: 'picked', dataUrl: dataUrl });
          } catch (e) {
            label.textContent = 'Upload Photo from Gallery';
            post({ type: 'error', message: 'Failed to prepare image for upload.' });
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  </script>
</body>
</html>`;

/**
 * Native-compatible Photo Upload button that opens the Android/iOS system Gallery
 * using react-native-webview's built-in file chooser (no extra native binary rebuild needed!),
 * center-crops & compresses the photo to 512x512 JPEG, and returns a clean base64 Data URL.
 */
export function PhotoUploadButton({
  uploading,
  onImagePicked,
  onError,
  label = 'Upload Photo from Gallery',
}: PhotoUploadButtonProps) {
  const handleWebPick = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onImagePicked(reader.result);
        }
      };
      reader.onerror = () => onError?.('Could not read the selected image.');
      reader.readAsDataURL(file);
    };
    input.click();
  };

  if (uploading) {
    return (
      <View style={styles.uploadingBtn}>
        <ActivityIndicator size="small" color="#FFFFFF" />
        <Text style={styles.uploadingText}>Uploading photo...</Text>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <Pressable onPress={handleWebPick} style={styles.webBtn}>
        <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
        <Text style={styles.uploadingText}>{label}</Text>
      </Pressable>
    );
  }

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'picked' && typeof msg.dataUrl === 'string') {
        onImagePicked(msg.dataUrl);
      } else if (msg.type === 'error' && typeof msg.message === 'string') {
        onError?.(msg.message);
      }
    } catch {
      onError?.('Unexpected response from photo picker.');
    }
  };

  return (
    <View style={styles.webViewBox}>
      <WebView
        originWhitelist={['*']}
        source={{ html: PICKER_HTML }}
        onMessage={handleMessage}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        javaScriptEnabled
        allowFileAccess
        style={styles.webView}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webViewBox: {
    width: '100%',
    maxWidth: 260,
    height: 46,
    borderRadius: RADII.md,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  uploadingBtn: {
    width: '100%',
    maxWidth: 260,
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: '#5B21B6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  webBtn: {
    width: '100%',
    maxWidth: 260,
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: '#7C3AED',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
