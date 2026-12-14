package com.pulseguard.phone.logic

import com.pulseguard.phone.model.ActivityState
import com.pulseguard.phone.model.ThresholdConfig
import com.pulseguard.phone.model.VitalReading
import com.pulseguard.phone.model.VitalType

sealed class EvaluationOutcome {
    data class Normal(val note: String? = null) : EvaluationOutcome()
    data class PendingRecheck(
        val reasons: List<String>,
        val consecutiveCount: Int,
        val requiredCount: Int
    ) : EvaluationOutcome()
    data class DangerConfirmed(
        val reasons: List<String>,
        val primaryType: VitalType
    ) : EvaluationOutcome()
}

class DangerDetector {
    private var consecutiveAbnormalCount = 0

    fun reset() {
        consecutiveAbnormalCount = 0
    }

    fun evaluate(
        reading: VitalReading,
        config: ThresholdConfig = ThresholdConfig()
    ): EvaluationOutcome {
        if (reading.fallDetected) {
            consecutiveAbnormalCount = 0
            return EvaluationOutcome.DangerConfirmed(
                reasons = listOf("Potential fall detected by motion sensor"),
                primaryType = VitalType.FALL
            )
        }

        val abnormalReasons = mutableListOf<String>()
        var primaryType = VitalType.HEART_RATE
        var ignoredExerciseHrNote: String? = null

        reading.heartRateBpm?.let { hr ->
            if (hr < config.restingHrMin) {
                abnormalReasons.add("Bradycardia: heart rate $hr bpm (< ${config.restingHrMin} bpm)")
                primaryType = VitalType.HEART_RATE
            } else if (hr > config.restingHrMax) {
                if (reading.activityState == ActivityState.EXERCISING) {
                    ignoredExerciseHrNote = "Elevated HR ($hr bpm) ignored because activity is Exercising"
                } else {
                    abnormalReasons.add("Resting tachycardia: $hr bpm (> ${config.restingHrMax} bpm)")
                    primaryType = VitalType.HEART_RATE
                }
            }
        }

        reading.spo2Percent?.let { spo2 ->
            if (spo2 < config.spo2Min) {
                abnormalReasons.add("Low oxygen saturation: SpO2 $spo2% (< ${config.spo2Min}%)")
                primaryType = VitalType.SPO2
            }
        }

        val sys = reading.systolicMmHg
        val dia = reading.diastolicMmHg
        if (sys != null && dia != null) {
            if (sys >= config.bpSystolicMax || dia >= config.bpDiastolicMax) {
                abnormalReasons.add(
                    "Hypertensive crisis: BP $sys/$dia mmHg (>= ${config.bpSystolicMax}/${config.bpDiastolicMax})"
                )
                primaryType = VitalType.BLOOD_PRESSURE
            } else if (sys < config.bpSystolicMin) {
                abnormalReasons.add(
                    "Hypotension: systolic BP $sys mmHg (< ${config.bpSystolicMin} mmHg)"
                )
                primaryType = VitalType.BLOOD_PRESSURE
            }
        }

        if (abnormalReasons.isEmpty()) {
            consecutiveAbnormalCount = 0
            return EvaluationOutcome.Normal(note = ignoredExerciseHrNote)
        }

        consecutiveAbnormalCount += 1
        val required = config.requiredConsecutiveAbnormal.coerceAtLeast(1)

        return if (consecutiveAbnormalCount >= required) {
            consecutiveAbnormalCount = 0
            EvaluationOutcome.DangerConfirmed(
                reasons = abnormalReasons,
                primaryType = primaryType
            )
        } else {
            EvaluationOutcome.PendingRecheck(
                reasons = abnormalReasons,
                consecutiveCount = consecutiveAbnormalCount,
                requiredCount = required
            )
        }
    }
}
