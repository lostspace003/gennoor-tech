# Temporary: the podcast-studio test scene with FLUX.1-dev on Kaggle's free GPUs, timed. No secrets in this file.
# Memory fix: the text encoders run on GPU 1 and are freed before the image model loads on GPU 0 (no CPU offload).
import gc, json, os, shutil, subprocess, sys, time
t0 = time.time()
T = {}
def mark(k):
    T[k] = round(time.time() - t0, 1)
    print(f"[{T[k]:7.1f}s] {k}", flush=True)
subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers>=0.32.2", "gguf>=0.10.0",
                       "accelerate", "transformers", "sentencepiece", "protobuf"])
mark("installed libraries")
import torch
from huggingface_hub import hf_hub_download, snapshot_download
from transformers import CLIPTextModel, CLIPTokenizer, T5EncoderModel, T5TokenizerFast
from diffusers import (AutoencoderKL, FlowMatchEulerDiscreteScheduler, FluxPipeline, FluxTransformer2DModel,
                       GGUFQuantizationConfig)
gpus = [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]
dtype = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
enc_dev = "cuda:1" if len(gpus) > 1 else "cuda:0"
print("GPUs:", gpus, "dtype:", dtype, flush=True)
gguf = hf_hub_download("city96/FLUX.1-dev-gguf", "flux1-dev-Q8_0.gguf")
# Text encoders, tokenizers and VAE are the same for dev and schnell; take them from the open schnell copy.
base = snapshot_download("unsloth/FLUX.1-schnell",
                         allow_patterns=["text_encoder/*", "text_encoder_2/*", "tokenizer/*", "tokenizer_2/*", "vae/*"])
mark("downloaded model")
cfg = "/kaggle/temp/devcfg"
os.makedirs(cfg + "/transformer", exist_ok=True)
json.dump({"_class_name": "FluxTransformer2DModel", "attention_head_dim": 128, "guidance_embeds": True, "in_channels": 64,
           "joint_attention_dim": 4096, "num_attention_heads": 24, "num_layers": 19, "num_single_layers": 38,
           "patch_size": 1, "pooled_projection_dim": 768}, open(cfg + "/transformer/config.json", "w"))
sched = FlowMatchEulerDiscreteScheduler(base_image_seq_len=256, base_shift=0.5, max_image_seq_len=4096, max_shift=1.15,
                                        num_train_timesteps=1000, shift=3.0, use_dynamic_shifting=True)
prompt = ("A cozy podcast studio at golden hour, drawn in a polished original 3D animated film style. Two friendly "
          "stylised cartoon hosts sit across a wooden desk, each speaking into a large studio microphone on a boom "
          "arm, headphones on, one gesturing with an open hand while the other listens and smiles. Warm amber "
          "practical lamps, soft rim light, a big window behind them showing a glowing city skyline at dusk, shelves "
          "with books and small plants, acoustic foam panels, a laptop and two coffee mugs on the desk, gentle "
          "depth of field, rich colour, cinematic wide shot, highly detailed, no text, no logos")
# 1) encode the prompt, then free the encoders
te = CLIPTextModel.from_pretrained(base, subfolder="text_encoder", torch_dtype=dtype).to(enc_dev)
te2 = T5EncoderModel.from_pretrained(base, subfolder="text_encoder_2", torch_dtype=dtype).to(enc_dev)
enc = FluxPipeline(scheduler=sched, text_encoder=te, tokenizer=CLIPTokenizer.from_pretrained(base, subfolder="tokenizer"),
                   text_encoder_2=te2, tokenizer_2=T5TokenizerFast.from_pretrained(base, subfolder="tokenizer_2"),
                   vae=None, transformer=None)
with torch.no_grad():
    pe, ppe, _ = enc.encode_prompt(prompt=prompt, prompt_2=None, device=torch.device(enc_dev), max_sequence_length=512)
pe, ppe = pe.to("cuda:0"), ppe.to("cuda:0")
del enc, te, te2; gc.collect(); torch.cuda.empty_cache()
mark("read the prompt (text encoders freed)")
# 2) the image model and VAE on GPU 0
tr = FluxTransformer2DModel.from_single_file(gguf, quantization_config=GGUFQuantizationConfig(compute_dtype=dtype),
                                             torch_dtype=dtype, config=cfg, subfolder="transformer").to("cuda:0")
vae = AutoencoderKL.from_pretrained(base, subfolder="vae", torch_dtype=dtype).to("cuda:0")
vae.enable_tiling()
pipe = FluxPipeline(scheduler=sched, text_encoder=None, tokenizer=None, text_encoder_2=None, tokenizer_2=None,
                    vae=vae, transformer=tr)
gc.collect()
mark("loaded model onto GPU")
out = "/kaggle/working"
draws = []
for seed in (7, 21):
    s = time.time()
    img = pipe(prompt_embeds=pe, pooled_prompt_embeds=ppe, height=768, width=1360, num_inference_steps=28,
               guidance_scale=3.5, generator=torch.Generator("cpu").manual_seed(seed)).images[0]
    secs = round(time.time() - s, 1)
    name = f"podcast-studio-dev-seed{seed}.png"
    img.save(os.path.join(out, name))
    draws.append({"file": name, "seconds": secs})
    mark(f"drew {name} in {secs}s")
    json.dump({"gpus": gpus, "dtype": str(dtype), "model": "FLUX.1-dev (Q8_0 GGUF), 28 steps, guidance 3.5, 1360x768",
               "marks_seconds_from_start": T, "draws": draws}, open(os.path.join(out, "timings.json"), "w"), indent=1)
print(json.dumps(T), flush=True)
