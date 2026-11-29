import 'package:flutter/foundation.dart';

/// True on Android phones and tablets only. Safe to call in the browser,
/// where dart:io's Platform throws.
bool get isAndroidPlatform => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
