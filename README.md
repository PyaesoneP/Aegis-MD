# Aegis-MD

Aegis-MD suggests how urgently an emergency patient needs to be seen. A nurse enters the complaint, vital signs and risk factors; the app answers with a category from the Australasian Triage Scale (ATS 1 to 5), its reasoning, and the guideline pages it used. It is built to run on one computer, with no patient data sent elsewhere.

**[Try the demo](https://pyaesonep.github.io/Aegis-MD/)** (please do not enter real patient details: the public demo runs in the cloud)

![The triage console: intake form on the left, the five ATS categories and their time targets on the right](docs/images/intake.webp)

> [!WARNING]
> This is a research prototype, not a medical device. Its urgency thresholds have not been clinically validated. Never use it for patient care.

## How it works

1. **Security checks** clean the text, block known prompt-injection patterns and limit request rates. [More](docs/security.md)
2. **Guideline search** finds relevant passages in 15 open-access documents from bodies such as WHO, NICE and ACEP. [Sources](docs/guidelines.md)
3. **A local model**, MedGemma 1.5 4B through Ollama, suggests a category and explains it.
4. **Fixed rules** set a minimum urgency from keywords, vital signs and risk factors. They can raise the model's suggestion, never lower it.

If guideline search fails, the model answers alone. If the model fails, the rules answer alone.

You can also attach a photo or X-ray. The same model gives it a separate risk label, which is shown beside the text result. **The image feature has never been evaluated**, so treat it as a demonstration only.

![Architecture diagram](assets/architecture.png)

## What we know about accuracy

Very little. The model was run on 17 cases written by the author, and matched the expected category in 16 on a GPU and 15 on a CPU. The one GPU failure was the dangerous kind: an 80-year-old on warfarin with a head injury was rated less urgent than intended.

Seventeen textbook cases cannot show that the system is safe, and the rules have changed since, so the test needs re-running. The same model also gave different answers on different hardware. [Full results and error analysis](docs/evaluation.md)

## Run it

You need Python 3.12, Node.js 20 and [Ollama](https://ollama.com).

```bash
git clone https://github.com/PyaesoneP/Aegis-MD.git
cd Aegis-MD
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt

ollama pull hf.co/unsloth/medgemma-1.5-4b-it-GGUF:UD-Q4_K_XL    # 3.4 GB
python data/chroma/chunk.py                         # once: build the guideline index
uvicorn app.main:app --port 8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev                                         # http://localhost:5173/Aegis-MD/
```

An answer takes 2 to 3 seconds on a 12 GB laptop GPU and about 30 seconds on a CPU. The public demo has no GPU, and its first answer can take 2 to 3 minutes while it starts.

Image analysis needs a runtime with the model's vision file, `mmproj-BF16.gguf`, from the same model repository. For example: `llama-server -m <model>.gguf --mmproj mmproj-BF16.gguf`. Turn images off with `Aegis_VISION_ENABLED=false`.

Or call the API directly:

```bash
curl -X POST http://localhost:8000/api/v1/triage \
  -F "chief_complaint=Central chest pain radiating to jaw, onset 40 min ago, sweating" \
  -F "age=65" -F "sex=male" -F "pain_score=8" \
  -F 'vitals={"hr":110,"rr":22,"spo2":94,"temp":37.1,"bp_systolic":160,"bp_diastolic":95}'
```

## Known limits

- The model can invent things. Citations help you check it; they do not prevent it.
- MedGemma has not been tested or tuned for emergency triage.
- The injection filter is a list of patterns and can be bypassed. It shows the technique and is not a complete defence.
- Submissions are not stored, but each request's time, urgency, security result and a hashed client address are logged.
- English only.

Found a safety problem or a way around the filter? Please open an issue.

## Documentation

| | |
| --- | --- |
| [API](docs/api.md) | Endpoints, fields and error responses |
| [Configuration](docs/configuration.md) | Every environment variable |
| [Deployment](docs/deployment.md) | Docker, Cloud Run and GitHub Pages |
| [Evaluation](docs/evaluation.md) | Runs against the real model, case by case |
| [Guidelines](docs/guidelines.md) | The documents behind the citations |
| [Security](docs/security.md) | The checks in front of the model |
| [Tests](docs/testing.md) | What the 478 backend and 43 frontend tests cover, and CI |

<details>
<summary>Three cases answered by the model</summary>

MedGemma 4B ran on a laptop GPU, with four of the listed guidelines loaded. The patients are invented.

**A severe allergic reaction, rated for immediate attention.** The model chose ATS-2 and the safety rules raised it to ATS-1.

![Result for a severe allergic reaction: ATS-1, Resuscitation, with the reasons and three cited pages](docs/images/result-severe.webp)

**An elderly patient with a fever, rated ATS-3**

![Result for an elderly patient with a fever: ATS-3, Urgent, with the reasons and three cited pages](docs/images/result-urgent.webp)

**Text and an X-ray together, rated ATS-2.** The model understated the X-ray: both lower leg bones are broken, and it reported one possible incomplete fracture at low risk. The rating came from the pain score and the patient being unable to walk. The X-ray is a [public-domain image](https://commons.wikimedia.org/wiki/File:Tibia_and_fibula_fracture.jpg).

![Result for a leg injury with an X-ray attached: ATS-2, Emergency, with a separate image assessment](docs/images/result-image.webp)

</details>

## Next

- Re-run the live evaluation, then grow it to 500 cases with a held-out set
- Detect manipulated images
- Support Burmese and Chinese

## Licence

The code is MIT; see [LICENSE](LICENSE). MedGemma has its own [terms of use](https://developers.google.com/health-ai-developer-foundations/terms), and each guideline belongs to its publisher. The project as a whole is for non-commercial research and education.

Built by [Pyae Sone](https://github.com/PyaesoneP), a medical student turned AI engineer, now studying computer science at SUTD.
