package com.pulseguard.phone.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.pulseguard.phone.model.HealthProfile
import com.pulseguard.phone.model.ThresholdConfig

@Composable
fun HealthProfileScreen(
    profile: HealthProfile,
    thresholds: ThresholdConfig,
    onSave: (HealthProfile, ThresholdConfig) -> Unit
) {
    var fullName by remember(profile) { mutableStateOf(profile.fullName) }
    var age by remember(profile) { mutableStateOf(profile.age.toString()) }
    var bloodGroup by remember(profile) { mutableStateOf(profile.bloodGroup) }
    var conditions by remember(profile) { mutableStateOf(profile.medicalConditions) }
    var medications by remember(profile) { mutableStateOf(profile.medications) }
    var emergencyNumber by remember(profile) { mutableStateOf(profile.emergencyNumber) }

    var hrMin by remember(thresholds) { mutableStateOf(thresholds.restingHrMin.toString()) }
    var hrMax by remember(thresholds) { mutableStateOf(thresholds.restingHrMax.toString()) }
    var spo2Min by remember(thresholds) { mutableStateOf(thresholds.spo2Min.toString()) }
    var bpSysMax by remember(thresholds) { mutableStateOf(thresholds.bpSystolicMax.toString()) }
    var bpDiaMax by remember(thresholds) { mutableStateOf(thresholds.bpDiastolicMax.toString()) }
    var bpSysMin by remember(thresholds) { mutableStateOf(thresholds.bpSystolicMin.toString()) }
    var recheckCount by remember(thresholds) { mutableStateOf(thresholds.requiredConsecutiveAbnormal.toString()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Health Profile", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = age, onValueChange = { age = it }, label = { Text("Age") }, modifier = Modifier.weight(1f))
            OutlinedTextField(value = bloodGroup, onValueChange = { bloodGroup = it }, label = { Text("Blood Group") }, modifier = Modifier.weight(1f))
        }
        OutlinedTextField(value = conditions, onValueChange = { conditions = it }, label = { Text("Medical Conditions") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = medications, onValueChange = { medications = it }, label = { Text("Current Medications") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = emergencyNumber, onValueChange = { emergencyNumber = it }, label = { Text("Local Emergency Number") }, modifier = Modifier.fillMaxWidth())

        HorizontalDivider(Modifier.padding(vertical = 8.dp))
        Text("Adjustable Demo Thresholds", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = hrMin, onValueChange = { hrMin = it }, label = { Text("Min Rest HR") }, modifier = Modifier.weight(1f))
            OutlinedTextField(value = hrMax, onValueChange = { hrMax = it }, label = { Text("Max Rest HR") }, modifier = Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = spo2Min, onValueChange = { spo2Min = it }, label = { Text("Min SpO2 %") }, modifier = Modifier.weight(1f))
            OutlinedTextField(value = recheckCount, onValueChange = { recheckCount = it }, label = { Text("Recheck Count") }, modifier = Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = bpSysMax, onValueChange = { bpSysMax = it }, label = { Text("Max Sys BP") }, modifier = Modifier.weight(1f))
            OutlinedTextField(value = bpDiaMax, onValueChange = { bpDiaMax = it }, label = { Text("Max Dia BP") }, modifier = Modifier.weight(1f))
            OutlinedTextField(value = bpSysMin, onValueChange = { bpSysMin = it }, label = { Text("Min Sys BP") }, modifier = Modifier.weight(1f))
        }

        Button(
            onClick = {
                onSave(
                    HealthProfile(
                        fullName = fullName.trim(),
                        age = age.toIntOrNull() ?: 25,
                        bloodGroup = bloodGroup.trim(),
                        medicalConditions = conditions.trim(),
                        medications = medications.trim(),
                        emergencyNumber = emergencyNumber.trim().ifBlank { "911" }
                    ),
                    ThresholdConfig(
                        restingHrMin = hrMin.toIntOrNull() ?: 40,
                        restingHrMax = hrMax.toIntOrNull() ?: 130,
                        spo2Min = spo2Min.toIntOrNull() ?: 90,
                        bpSystolicMax = bpSysMax.toIntOrNull() ?: 180,
                        bpDiastolicMax = bpDiaMax.toIntOrNull() ?: 120,
                        bpSystolicMin = bpSysMin.toIntOrNull() ?: 90,
                        requiredConsecutiveAbnormal = recheckCount.toIntOrNull() ?: 2
                    )
                )
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Save Profile & Thresholds")
        }
    }
}
