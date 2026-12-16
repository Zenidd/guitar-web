#!/usr/bin/env bash
# Descarga las muestras de guitarra (tonejs-instruments, CC-BY 3.0) y copia solo las que usa la app
# a public/samples/<instrumento>/. Uso: scripts/fetch-samples.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BASE=https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples
DL=$(mktemp -d)
trap 'rm -rf "$DL"' EXIT

# instrumento destino | carpeta origen | notas (nombre de fichero sin .mp3)
SETS=(
  "acoustic|guitar-acoustic|D2 E2 Fs2 Gs2 As2 C3 D3 E3 Fs3 Gs3 As3 C4 D4 E4 Fs4 Gs4 As4 C5 D5"
  "nylon|guitar-nylon|B1 D2 E2 Fs2 Gs2 B2 Cs3 E3 G3 A3 B3 Cs4 E4 Fs4 A4 B4 Cs5 E5 G5 As5"
  "electric|guitar-electric|Cs2 E2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 C6"
  "bass|bass-electric|E1 G1 As1 Cs2 E2 G2 As2 Cs3 E3 G3 As3 Cs4 E4 G4 As4 Cs5"
)

for set in "${SETS[@]}"; do
  IFS='|' read -r dest src notes <<<"$set"
  mkdir -p "$DL/$dest" "public/samples/$dest"
  rm -f "public/samples/$dest"/*.mp3
  for n in $notes; do
    curl -fsSL "$BASE/$src/$n.mp3" -o "$DL/$dest/$n.mp3"
    file -b "$DL/$dest/$n.mp3" | grep -qiE 'audio|mpeg|ID3' || { echo "no es audio: $src/$n"; exit 1; }
    cp "$DL/$dest/$n.mp3" "public/samples/$dest/$n.mp3"
  done
  echo "$dest: $(du -sh "public/samples/$dest" | cut -f1)"
done
