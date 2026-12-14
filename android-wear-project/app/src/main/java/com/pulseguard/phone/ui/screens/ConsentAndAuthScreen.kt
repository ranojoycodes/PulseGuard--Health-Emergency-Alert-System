package com.pulseguard.phone.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp

@Composable
fun AuthScreen(
    authError: String?,
    onEmailSignIn: (String, String) -> Unit,
    onEmailSignUp: (String, String, String) -> Unit,
    onGoogleSignInClick: () -> Unit
) {
    var isSignUp by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "PulseGuard",
            style = MaterialTheme.typography.headlineLarge,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = "Student Prototype — Not a Medical Device",
            style = MaterialTheme.typography.labelLarge,
            color = Color(0xFFB45309)
        )
        Spacer(Modifier.height(20.dp))

        if (isSignUp) {
            OutlinedTextField(
                value = fullName,
                onValueChange = { fullName = it },
                label = { Text("Full Name") },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(12.dp))
        }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(12.dp))

        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth()
        )

        if (!authError.isNullOrBlank()) {
            Spacer(Modifier.height(10.dp))
            Text(text = authError, color = MaterialTheme.colorScheme.error)
        }

        Spacer(Modifier.height(16.dp))
        Button(
            onClick = {
                if (isSignUp) onEmailSignUp(email, password, fullName)
                else onEmailSignIn(email, password)
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(if (isSignUp) "Create Patient Account" else "Sign In with Email")
        }

        Spacer(Modifier.height(10.dp))
        OutlinedButton(
            onClick = onGoogleSignInClick,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Continue with Google")
        }

        Spacer(Modifier.height(8.dp))
        TextButton(
            onClick = { isSignUp = !isSignUp },
            modifier = Modifier.align(Alignment.CenterHorizontally)
        ) {
            Text(if (isSignUp) "Already have an account? Sign In" else "Need an account? Sign Up")
        }
    }
}

@Composable
fun ConsentScreen(
    onGrantConsent: (disclaimer: Boolean, healthData: Boolean, location: Boolean) -> Unit
) {
    var acceptedDisclaimer by remember { mutableStateOf(false) }
    var healthConsent by remember { mutableStateOf(false) }
    var locationConsent by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "Safety & Privacy Consent",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold
        )

        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF3C7))
        ) {
            Column(Modifier.padding(16.dp)) {
                Text(
                    text = "Important Prototype Notice",
                    fontWeight = FontWeight.SemiBold,
                    color = Color(0xFF92400E)
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "PulseGuard is a student educational prototype and is NOT a certified medical device. Do not rely on it as a substitute for professional medical care or calling emergency services directly.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color(0xFF78350F)
                )
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = acceptedDisclaimer, onCheckedChange = { acceptedDisclaimer = it })
            Text("I understand PulseGuard is a prototype, not a medical device.")
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = healthConsent, onCheckedChange = { healthConsent = it })
            Text("I consent to collecting heart rate, activity, SpO2, and blood pressure readings for emergency monitoring.")
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = locationConsent, onCheckedChange = { locationConsent = it })
            Text("I consent to sharing my live GPS location with chosen emergency contacts and assigned clinics only during an active alert.")
        }

        Spacer(Modifier.height(8.dp))
        Button(
            onClick = { onGrantConsent(acceptedDisclaimer, healthConsent, locationConsent) },
            enabled = acceptedDisclaimer && healthConsent && locationConsent,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Accept & Start Monitoring")
        }
    }
}
