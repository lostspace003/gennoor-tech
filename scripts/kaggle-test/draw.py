# Temporary: one test picture with FLUX.1-schnell on Kaggle's free GPU, timed. No secrets in this file.
import json, os, subprocess, sys, time
t0 = time.time()
T = {}
def mark(k):
    T[k] = round(time.time() - t0, 1)
    print(f"[{T[k]:7.1f}s] {k}", flush=True)
os.environ.setdefault("HF_HUB_ENABLE_HF_TRANSFER", "0")
subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers>=0.32.2", "gguf>=0.10.0",
                       "accelerate", "transformers", "sentencepiece", "protobuf"])
mark("installed libraries")
import torch
from huggingface_hub import hf_hub_download, snapshot_download
from diffusers import FluxPipeline, FluxTransformer2DModel, GGUFQuantizationConfig
gpus = [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]
dtype = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
print("GPUs:", gpus, "dtype:", dtype, flush=True)
gguf = hf_hub_download("city96/FLUX.1-schnell-gguf", "flux1-schnell-Q8_0.gguf")
base = snapshot_download("black-forest-labs/FLUX.1-schnell",
                         allow_patterns=["model_index.json", "scheduler/*", "text_encoder/*", "text_encoder_2/*",
                                         "tokenizer/*", "tokenizer_2/*", "vae/*", "transformer/config.json"])
mark("downloaded model")
tr = FluxTransformer2DModel.from_single_file(gguf, quantization_config=GGUFQuantizationConfig(compute_dtype=dtype),
                                             torch_dtype=dtype, config=base, subfolder="transformer")
pipe = FluxPipeline.from_pretrained(base, transformer=tr, torch_dtype=dtype)
pipe.enable_model_cpu_offload()
pipe.vae.enable_tiling()
mark("loaded model onto GPU")
prompt = ("A cozy podcast studio at golden hour, drawn in a polished original 3D animated film style. Two friendly "
          "stylised cartoon hosts sit across a wooden desk, each speaking into a large studio microphone on a boom "
          "arm, headphones on, one gesturing with an open hand while the other listens and smiles. Warm amber "
          "practical lamps, soft rim light, a big window behind them showing a glowing city skyline at dusk, shelves "
          "with books and small plants, acoustic foam panels, a laptop and two coffee mugs on the desk, gentle "
          "depth of field, rich colour, cinematic wide shot, highly detailed, no text, no logos")
out = "/kaggle/working"
draws = []
for seed in (7, 21):
    s = time.time()
    img = pipe(prompt, height=768, width=1360, num_inference_steps=4, guidance_scale=0.0,
               max_sequence_length=256, generator=torch.Generator("cpu").manual_seed(seed)).images[0]
    secs = round(time.time() - s, 1)
    name = f"podcast-studio-seed{seed}.png"
    img.save(os.path.join(out, name))
    draws.append({"file": name, "seconds": secs})
    mark(f"drew {name} in {secs}s")
json.dump({"gpus": gpus, "dtype": str(dtype), "model": "FLUX.1-schnell (Q8_0 GGUF transformer), 4 steps, 1360x768",
           "marks_seconds_from_start": T, "draws": draws}, open(os.path.join(out, "timings.json"), "w"), indent=1)
print(json.dumps(T), flush=True)
