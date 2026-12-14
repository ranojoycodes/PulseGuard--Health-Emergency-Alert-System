package com.pulseguard.phone.simulator

import com.pulseguard.phone.model.ActivityState
import com.pulseguard.phone.model.DataSource
import com.pulseguard.phone.model.VitalReading
import java.util.UUID
import kotlin.random.Random

enum class SimulatorScenario(val title: String, val description: String) {
    NORMAL_REST("Normal Resting", "HR 72 bpm, SpO2 98%, BP 118/76 mmHg"),
    EXERCISE_HIGH_HR("Exercise (High HR Ignored)", "HR 154 bpm while Exercising — should not alarm"),
    RESTING_TACHYCARDIA("Dangerous High HR at Rest", "HR 148 bpm while Resting"),
    BRADYCARDIA("Dangerous Low HR", "HR 34 bpm while Resting"),
    LOW_SPO2("Low Oxygen (Hypoxia)", "SpO2 85% via Health Connect simulator"),
    HIGH_BP("Hypertensive Crisis", "BP 192/124 mmHg via cuff simulator"),
    LOW_BP("Low Blood Pressure", "BP 82/54 mmHg via cuff simulator"),
    FALL_EVENT("Sudden Fall Detected", "Simulated watch accelerometer fall event")
}

class VitalSimulatorEngine {
    fun generateReading(
        scenario: SimulatorScenario,
        nowMs: Long = System.currentTimeMillis()
    ): VitalReading {
        val jitterHr = Random.nextInt(-2, 3)
        return when (scenario) {
            SimulatorScenario.NORMAL_REST -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 72 + jitterHr,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 98,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 20_000L,
                systolicMmHg = 118,
                diastolicMmHg = 76,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 60_000L,
                recordedAtMs = nowMs
            )

            SimulatorScenario.EXERCISE_HIGH_HR -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 154 + jitterHr,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.EXERCISING,
                spo2Percent = 97,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 15_000L,
                systolicMmHg = 136,
                diastolicMmHg = 82,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 90_000L,
                recordedAtMs = nowMs
            )

            SimulatorScenario.RESTING_TACHYCARDIA -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 148,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 96,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 10_000L,
                systolicMmHg = 128,
                diastolicMmHg = 82,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 45_000L,
                recordedAtMs = nowMs
            )

            SimulatorScenario.BRADYCARDIA -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 34,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 95,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 10_000L,
                systolicMmHg = 104,
                diastolicMmHg = 68,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 45_000L,
                recordedAtMs = nowMs
            )

            SimulatorScenario.LOW_SPO2 -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 102,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 85,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs,
                systolicMmHg = 122,
                diastolicMmHg = 78,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 30_000L,
                recordedAtMs = nowMs
            )

            SimulatorScenario.HIGH_BP -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 94,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 97,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 15_000L,
                systolicMmHg = 192,
                diastolicMmHg = 124,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs,
                recordedAtMs = nowMs
            )

            SimulatorScenario.LOW_BP -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 108,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 96,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 15_000L,
                systolicMmHg = 82,
                diastolicMmHg = 54,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs,
                recordedAtMs = nowMs
            )

            SimulatorScenario.FALL_EVENT -> VitalReading(
                id = UUID.randomUUID().toString(),
                heartRateBpm = 112,
                heartRateSource = DataSource.SIMULATOR,
                heartRateTimestampMs = nowMs,
                activityState = ActivityState.RESTING,
                spo2Percent = 96,
                spo2Source = DataSource.SIMULATOR,
                spo2TimestampMs = nowMs - 15_000L,
                systolicMmHg = 120,
                diastolicMmHg = 78,
                bpSource = DataSource.SIMULATOR,
                bpTimestampMs = nowMs - 30_000L,
                fallDetected = true,
                fallSource = DataSource.SIMULATOR,
                recordedAtMs = nowMs
            )
        }
    }
}
