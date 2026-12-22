# TEMPORARY (never merged): draws the Rattle film's backgrounds with FLUX.1-dev on Kaggle's GPUs. No secrets in this file.
# The workflow puts JOBS = <backgrounds.json> above this text. Encoders run first on GPU 1 and are freed (memory fix).
import gc, json, os, subprocess, sys, time
t0 = time.time()
def mark(k): print(f"[{time.time()-t0:7.1f}s] {k}", flush=True)
subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers>=0.32.2", "gguf>=0.10.0",
                       "accelerate", "transformers", "sentencepiece", "protobuf"])
import torch
from huggingface_hub import hf_hub_download, snapshot_download
from transformers import CLIPTextModel, CLIPTokenizer, T5EncoderModel, T5TokenizerFast
from diffusers import AutoencoderKL, FlowMatchEulerDiscreteScheduler, FluxPipeline, FluxTransformer2DModel, GGUFQuantizationConfig
gpus = [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]
dtype = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
enc_dev = "cuda:1" if len(gpus) > 1 else "cuda:0"
print("GPUs:", gpus, dtype, flush=True)
gguf = hf_hub_download("city96/FLUX.1-dev-gguf", "flux1-dev-Q8_0.gguf")
base = snapshot_download("unsloth/FLUX.1-schnell", allow_patterns=["text_encoder/*", "text_encoder_2/*", "tokenizer/*", "tokenizer_2/*", "vae/*"])
mark("downloaded")
cfg = "/kaggle/temp/devcfg"; os.makedirs(cfg + "/transformer", exist_ok=True)
json.dump({"_class_name": "FluxTransformer2DModel", "attention_head_dim": 128, "guidance_embeds": True, "in_channels": 64,
           "joint_attention_dim": 4096, "num_attention_heads": 24, "num_layers": 19, "num_single_layers": 38,
           "patch_size": 1, "pooled_projection_dim": 768}, open(cfg + "/transformer/config.json", "w"))
sched = FlowMatchEulerDiscreteScheduler(base_image_seq_len=256, base_shift=0.5, max_image_seq_len=4096, max_shift=1.15,
                                        num_train_timesteps=1000, shift=3.0, use_dynamic_shifting=True)
W, H = JOBS["size"]
items = JOBS["items"]
te = CLIPTextModel.from_pretrained(base, subfolder="text_encoder", torch_dtype=dtype).to(enc_dev)
te2 = T5EncoderModel.from_pretrained(base, subfolder="text_encoder_2", torch_dtype=dtype).to(enc_dev)
enc = FluxPipeline(scheduler=sched, text_encoder=te, tokenizer=CLIPTokenizer.from_pretrained(base, subfolder="tokenizer"),
                   text_encoder_2=te2, tokenizer_2=T5TokenizerFast.from_pretrained(base, subfolder="tokenizer_2"), vae=None, transformer=None)
embs = {}
with torch.no_grad():
    for name, seed, desc in items:
        pe, ppe, _ = enc.encode_prompt(prompt=desc + ". " + JOBS["style"], prompt_2=None, device=torch.device(enc_dev), max_sequence_length=512)
        embs[name] = (pe.to("cpu"), ppe.to("cpu"))
del enc, te, te2; gc.collect(); torch.cuda.empty_cache()
mark(f"read {len(items)} prompts")
tr = FluxTransformer2DModel.from_single_file(gguf, quantization_config=GGUFQuantizationConfig(compute_dtype=dtype),
                                             torch_dtype=dtype, config=cfg, subfolder="transformer").to("cuda:0")
vae = AutoencoderKL.from_pretrained(base, subfolder="vae", torch_dtype=dtype).to("cuda:0"); vae.enable_tiling()
pipe = FluxPipeline(scheduler=sched, text_encoder=None, tokenizer=None, text_encoder_2=None, tokenizer_2=None, vae=vae, transformer=tr)
mark("model on GPU")
out = "/kaggle/working"; done = []
for name, seed, desc in items:
    s = time.time(); pe, ppe = embs[name]
    img = pipe(prompt_embeds=pe.to("cuda:0"), pooled_prompt_embeds=ppe.to("cuda:0"), height=H, width=W, num_inference_steps=28,
               guidance_scale=3.5, generator=torch.Generator("cpu").manual_seed(seed)).images[0]
    img.save(os.path.join(out, name + ".jpg"), quality=93)
    done.append({"name": name, "seconds": round(time.time() - s, 1)}); mark(f"drew {name}")
    json.dump(done, open(os.path.join(out, "done.json"), "w"), indent=1)
mark("all drawn")
