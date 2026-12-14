package com.pulseguard.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import com.pulseguard.wear.service.PhoneSyncClient
import com.pulseguard.wear.service.WearFallDetector
import com.pulseguard.wear.service.WearHealthServicesManager
import com.pulseguard.wear.ui.WearApp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class WearMainActivity : ComponentActivity() {
    private var fallDetector: WearFallDetector? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val healthManager = WearHealthServicesManager(this)
        val syncClient = PhoneSyncClient(this)

        setContent {
            val scope = rememberCoroutineScope()
            var heartRate by remember { mutableStateOf<Int?>(72) }
            var isExercising by remember { mutableStateOf(false) }
            var simulatorMode by remember { mutableStateOf(true) }
            var lastTimestamp by remember { mutableStateOf<Long?>(System.currentTimeMillis()) }
            var countdown by remember { mutableStateOf<Int?>(null) }

            LaunchedEffect(simulatorMode) {
                if (!simulatorMode && healthManager.supportsHeartRate()) {
                    healthManager.observeHeartRate().collect { bpm ->
                        heartRate = bpm
                        lastTimestamp = System.currentTimeMillis()
                        syncClient.sendVitalReading(bpm, isExercising, false, "WEAR_OS_HEALTH_SERVICES")
                    }
                }
            }

            LaunchedEffect(countdown) {
                val cur = countdown ?: return@LaunchedEffect
                if (cur <= 0) {
                    countdown = null
                    syncClient.sendSos()
                } else {
                    delay(1000L)
                    countdown = cur - 1
                }
            }

            fallDetector = remember {
                WearFallDetector(this) {
                    scope.launch {
                        syncClient.sendVitalReading(heartRate ?: 110, isExercising, true, "WEAR_OS_HEALTH_SERVICES")
                        countdown = 30
                    }
                }.also { if (it.isSupported()) it.start() }
            }

            WearApp(
                heartRateBpm = heartRate,
                isExercising = isExercising,
                simulatorMode = simulatorMode,
                lastTimestampMs = lastTimestamp,
                countdownSeconds = countdown,
                onToggleSimulator = { simulatorMode = it },
                onToggleExercise = { next ->
                    isExercising = next
                    scope.launch {
                        syncClient.sendVitalReading(
                            heartRate ?: 72,
                            next,
                            false,
                            if (simulatorMode) "SIMULATOR" else "WEAR_OS_HEALTH_SERVICES"
                        )
                    }
                },
                onSimulateDangerHr = {
                    heartRate = 148
                    lastTimestamp = System.currentTimeMillis()
                    scope.launch {
                        syncClient.sendVitalReading(148, isExercising, false, "SIMULATOR")
                    }
                },
                onTriggerSos = {
                    countdown = 30
                    scope.launch { syncClient.sendSos() }
                },
                onCancelOk = {
                    countdown = null
                    scope.launch { syncClient.sendImOk() }
                }
            )
        }
    }

    override fun onDestroy() {
        fallDetector?.stop()
        super.onDestroy()
    }
}
