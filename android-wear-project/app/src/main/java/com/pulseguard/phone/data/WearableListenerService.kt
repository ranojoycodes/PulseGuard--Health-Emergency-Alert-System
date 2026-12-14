package com.pulseguard.phone.data

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.WearableListenerService as GmsWearableListenerService
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow

data class WatchVitalPayload(
    val heartRateBpm: Int?,
    val isExercising: Boolean,
    val fallDetected: Boolean,
    val source: String,
    val timestampMs: Long
)

object WatchEventBus {
    private val _vitals = MutableSharedFlow<WatchVitalPayload>(extraBufferCapacity = 16)
    val vitals = _vitals.asSharedFlow()

    private val _sosEvents = MutableSharedFlow<Long>(extraBufferCapacity = 4)
    val sosEvents = _sosEvents.asSharedFlow()

    private val _okCancelledEvents = MutableSharedFlow<Long>(extraBufferCapacity = 4)
    val okCancelledEvents = _okCancelledEvents.asSharedFlow()

    fun emitVital(payload: WatchVitalPayload) {
        _vitals.tryEmit(payload)
    }

    fun emitSos(timestampMs: Long) {
        _sosEvents.tryEmit(timestampMs)
    }

    fun emitOkCancelled(timestampMs: Long) {
        _okCancelledEvents.tryEmit(timestampMs)
    }
}

class WearableListenerService : GmsWearableListenerService() {

    override fun onDataChanged(dataEvents: DataEventBuffer) {
        for (event in dataEvents) {
            if (event.type == DataEvent.TYPE_CHANGED &&
                event.dataItem.uri.path == "/pulseguard/vitals"
            ) {
                val dataMap = DataMapItem.fromDataItem(event.dataItem).dataMap
                val payload = WatchVitalPayload(
                    heartRateBpm = if (dataMap.containsKey("hr")) dataMap.getInt("hr") else null,
                    isExercising = dataMap.getBoolean("exercising", false),
                    fallDetected = dataMap.getBoolean("fall", false),
                    source = dataMap.getString("source") ?: "WEAR_OS_HEALTH_SERVICES",
                    timestampMs = dataMap.getLong("timestampMs", System.currentTimeMillis())
                )
                WatchEventBus.emitVital(payload)
            }
        }
    }

    override fun onMessageReceived(messageEvent: MessageEvent) {
        when (messageEvent.path) {
            "/pulseguard/sos" -> WatchEventBus.emitSos(System.currentTimeMillis())
            "/pulseguard/im_ok" -> WatchEventBus.emitOkCancelled(System.currentTimeMillis())
        }
    }
}
