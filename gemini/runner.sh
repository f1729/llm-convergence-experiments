#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'

MODELS=(
	# son distintos ???
	google/gemini-2.5-flash
	google/gemini-live-2.5-flash

	google/gemini-2.5-pro
	google/gemini-3-flash-preview
	google/gemini-3-pro-preview

	# son distintos???
	google/gemini-3.1-pro-preview
	google/gemini-3.1-pro-preview-customtools

	# ni idea que onda con eso, es 3.1? o un alias a algún otro?
	google/gemini-flash-latest
)
REASONING_VARIANTS=(minimal high max)

for model in "${MODELS[@]}"; do
	safe_model="${model//\//-}"

	for variant in "${REASONING_VARIANTS[@]}"; do
		prompt_idx=1

		while IFS= read -r prompt; do
			[[ -z ${prompt} ]] && continue

			outputdir="${PWD}/output/${safe_model}-${variant}-prompt-${prompt_idx}"
			[[ -d ${outputdir} ]] && continue
			mkdir -p "${outputdir}"

			echo "Running ${model} :: ${variant} :: prompt: ${prompt_idx}"
			options=(
				--agent build
				--dir "${outputdir}"
				--format json
				--model "${model}"
				--print-logs
				--log-level WARN
			)
			[[ "${variant}" != "none" ]] && options+=(--variant "${variant}")
			opencode run "${options[@]}" "${prompt}" | tee "${outputdir}/session.log"

			((prompt_idx++))
		done < <(sed -n 's/^ *- *"\(.*\)"/\1/p' prompts.yaml || true)
	done
done
