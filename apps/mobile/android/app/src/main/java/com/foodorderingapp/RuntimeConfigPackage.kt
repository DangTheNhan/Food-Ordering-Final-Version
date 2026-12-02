package com.foodorderingapp

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.uimanager.ViewManager

class RuntimeConfigPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(RuntimeConfigModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

private class RuntimeConfigModule(private val appContext: ReactApplicationContext) : ReactContextBaseJavaModule(appContext) {
  override fun getName() = "FoodOrderRuntimeConfig"

  private fun readStringResource(name: String): String {
    val id = appContext.resources.getIdentifier(name, "string", appContext.packageName)
    return if (id != 0) appContext.getString(id) else ""
  }

  override fun getConstants(): Map<String, Any> = mapOf(
    "apiBaseUrl" to BuildConfig.STAGING_API_BASE_URL,
    "googleWebClientId" to readStringResource("default_web_client_id"),
  )
}
