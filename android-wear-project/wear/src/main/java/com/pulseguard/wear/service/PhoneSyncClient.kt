package com.pulseguard.wear.service

import android.content.Context
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.tasks.await

class PhoneSyncClient(context: Context) {
    private val dataClient = Wearable.getDataClient(context)
    private val messageClient = Wearable.getMessageClient(context)
    private val nodeClient = Wearable.getNodeClient(context)

    suspend fun sendVitalReading(
        heartRateBpm: Int,
        isExercising: Boolean,
        fallDetected: Boolean,
        source: String
    ) {
        val request = PutDataMapRequest.create("/pulseguard/vitals").apply {
            dataMap.putInt("hr", heartRateBpm)
            dataMap.putBoolean("exercising", isExercising)
            dataMap.putBoolean("fall", fallDetected)
            dataMap.putString("source", source)
            dataMap.putLong("timestampMs", System.currentTimeMillis())
        }.asPutDataRequest().setUrgent()

        runCatching { dataClient.putDataItem(request).await() }
    }

    suspend fun sendSos() {
        val nodes = runCatching { nodeClient.connectedNodes.await() }.getOrDefault(emptyList())
        for (node in nodes) {
            runCatching { messageClient.sendMessage(node.id, "/pulseguard/sos", byteArrayOf()).await() }
        }
    }

    suspend fun sendImOk() {
        val nodes = runCatching { nodeClient.connectedNodes.await() }.getOrDefault(emptyList())
        for (node in nodes) {
            runCatching { messageClient.sendMessage(node.id, "/pulseguard/im_ok", byteArrayOf()).await() }
        }
    }
}
