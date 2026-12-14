#define BUZZER_PIN D1

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);
}

void loop() {
  Serial.println("BUZZER ON");
  digitalWrite(BUZZER_PIN, HIGH);
  delay(1000);

  Serial.println("BUZZER OFF");
  digitalWrite(BUZZER_PIN, LOW);
  delay(1000);
}