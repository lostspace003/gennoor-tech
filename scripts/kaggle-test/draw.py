# Temporary: the user's two characters redrawn into two film scenes with FLUX.1 Kontext dev on Kaggle, timed.
# The reference picture is embedded below by the GitHub job. No secrets in this file.
import base64, gc, io, json, os, subprocess, sys, time
t0 = time.time()
T = {}
def mark(k):
    T[k] = round(time.time() - t0, 1)
    print(f"[{T[k]:7.1f}s] {k}", flush=True)
subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers>=0.35.0", "gguf>=0.10.0",
                       "accelerate", "transformers", "sentencepiece", "protobuf"])
mark("installed libraries")
import torch
from PIL import Image
from huggingface_hub import hf_hub_download, snapshot_download
from transformers import CLIPTextModel, CLIPTokenizer, T5EncoderModel, T5TokenizerFast
from diffusers import (AutoencoderKL, FlowMatchEulerDiscreteScheduler, FluxKontextPipeline, FluxTransformer2DModel,
                       GGUFQuantizationConfig)
REF = Image.open(io.BytesIO(base64.b64decode("__REF_B64__"))).convert("RGB")
gpus = [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]
dtype = torch.bfloat16 if torch.cuda.get_device_capability(0)[0] >= 8 else torch.float16
enc_dev = "cuda:1" if len(gpus) > 1 else "cuda:0"
print("GPUs:", gpus, "dtype:", dtype, "ref:", REF.size, flush=True)
gguf = hf_hub_download("QuantStack/FLUX.1-Kontext-dev-GGUF", "flux1-kontext-dev-Q6_K.gguf")
base = snapshot_download("unsloth/FLUX.1-schnell",
                         allow_patterns=["text_encoder/*", "text_encoder_2/*", "tokenizer/*", "tokenizer_2/*", "vae/*"])
mark("downloaded model")
cfg = "/kaggle/temp/kcfg"
os.makedirs(cfg + "/transformer", exist_ok=True)
json.dump({"_class_name": "FluxTransformer2DModel", "attention_head_dim": 128, "guidance_embeds": True, "in_channels": 64,
           "joint_attention_dim": 4096, "num_attention_heads": 24, "num_layers": 19, "num_single_layers": 38,
           "patch_size": 1, "pooled_projection_dim": 768}, open(cfg + "/transformer/config.json", "w"))
sched = FlowMatchEulerDiscreteScheduler(base_image_seq_len=256, base_shift=0.5, max_image_seq_len=4096, max_shift=1.15,
                                        num_train_timesteps=1000, shift=3.0, use_dynamic_shifting=True)
KEEP = ("Keep both men exactly as they are: the same faces, skin tone, eyes, hairstyles, the older man's short beard, "
        "and the same clothes: the bearded man in the mustard-yellow bomber jacket over a navy t-shirt, the younger man "
        "in the olive-green and cream bomber jacket over a white t-shirt. ")
STYLE = " Polished 3D animated feature-film style, soft cinematic lighting, rich colour, wide 16:9 shot, no text."
SCENES = {
    "podcast-studio": KEEP + "Place them seated opposite each other at a wooden desk in a cozy podcast studio at golden "
        "hour, both wearing over-ear headphones and talking into studio microphones on desk stands, the bearded man "
        "gesturing as he explains, the younger man listening and smiling. Warm lamps, a big window behind them with a "
        "city skyline at dusk, shelves with books and plants, two coffee mugs on the desk." + STYLE,
    "college-corridor": KEEP + "Place them walking side by side down a bright college corridor in the morning, the "
        "bearded man carrying a laptop under his arm and talking, the younger man holding notebooks and laughing, "
        "students and notice boards blurred in the background, sunlight through tall windows." + STYLE,
}
te = CLIPTextModel.from_pretrained(base, subfolder="text_encoder", torch_dtype=dtype).to(enc_dev)
te2 = T5EncoderModel.from_pretrained(base, subfolder="text_encoder_2", torch_dtype=dtype).to(enc_dev)
enc = FluxKontextPipeline(scheduler=sched, text_encoder=te, tokenizer=CLIPTokenizer.from_pretrained(base, subfolder="tokenizer"),
                          text_encoder_2=te2, tokenizer_2=T5TokenizerFast.from_pretrained(base, subfolder="tokenizer_2"),
                          vae=None, transformer=None)
emb = {}
with torch.no_grad():
    for k, p in SCENES.items():
        pe, ppe, _ = enc.encode_prompt(prompt=p, prompt_2=None, device=torch.device(enc_dev), max_sequence_length=512)
        emb[k] = (pe.to("cuda:0"), ppe.to("cuda:0"))
del enc, te, te2; gc.collect(); torch.cuda.empty_cache()
mark("read the prompts (text encoders freed)")
tr = FluxTransformer2DModel.from_single_file(gguf, quantization_config=GGUFQuantizationConfig(compute_dtype=dtype),
                                             torch_dtype=dtype, config=cfg, subfolder="transformer").to("cuda:0")
# The VAE runs in full precision on GPU 1: in half precision it overflowed and the first test came out black.
vae = AutoencoderKL.from_pretrained(base, subfolder="vae", torch_dtype=torch.float32).to(enc_dev)
vae.enable_tiling()
# In half precision some values overflow and the picture turns black (first two tries). Cap every block's output,
# the same guard other FLUX tools use on older graphics cards.
def _cap(mod, inp, out):
    f = lambda o: torch.nan_to_num(o, nan=0.0, posinf=65504.0, neginf=-65504.0) if torch.is_tensor(o) and o.dtype == torch.float16 else o
    return tuple(f(o) for o in out) if isinstance(out, tuple) else f(out)
def guard(model):
    for b in list(model.transformer_blocks) + list(model.single_transformer_blocks):
        b.register_forward_hook(_cap)
if dtype == torch.float16:
    guard(tr)
# The pipeline itself holds only the image model on GPU 0; the VAE is used by hand below.
pipe = FluxKontextPipeline(scheduler=sched, text_encoder=None, tokenizer=None, text_encoder_2=None, tokenizer_2=None,
                           vae=None, transformer=tr)
assert pipe.vae_scale_factor == 8 and pipe.latent_channels == 16
# Reference picture -> latents once, reused for every scene (this is what keeps the pair the same).
from diffusers.pipelines.flux.pipeline_flux_kontext import PREFERRED_KONTEXT_RESOLUTIONS
ar = REF.width / REF.height
rw, rh = min((abs(ar - w / h), w, h) for w, h in PREFERRED_KONTEXT_RESOLUTIONS)[1:]
ref_t = pipe.image_processor.preprocess(REF.resize((rw, rh), Image.LANCZOS), rh, rw).to(enc_dev, torch.float32)
with torch.no_grad():
    lat = vae.encode(ref_t).latent_dist.mode()
REF_LAT = ((lat - vae.config.shift_factor) * vae.config.scaling_factor).to("cuda:0", dtype)
print("reference latents", tuple(REF_LAT.shape), "nan:", bool(torch.isnan(REF_LAT).any()), "max:", float(REF_LAT.abs().max()), flush=True)
gc.collect()
mark("loaded model onto GPU")
out = "/kaggle/working"
draws = []
for k, (pe, ppe) in emb.items():
    s = time.time()
    H, W = 752, 1392
    lat = pipe(image=REF_LAT, prompt_embeds=pe, pooled_prompt_embeds=ppe, height=H, width=W, num_inference_steps=28,
               guidance_scale=2.5, generator=torch.Generator("cpu").manual_seed(7), output_type="latent",
               _auto_resize=False).images
    print(k, "output latents nan:", bool(torch.isnan(lat).any()), flush=True)
    lat = pipe._unpack_latents(lat, H, W, pipe.vae_scale_factor).to(enc_dev, torch.float32)
    lat = lat / vae.config.scaling_factor + vae.config.shift_factor
    with torch.no_grad():
        img = pipe.image_processor.postprocess(vae.decode(lat).sample, output_type="pil")[0]
    secs = round(time.time() - s, 1)
    name = f"pair-{k}.png"
    img.save(os.path.join(out, name))
    draws.append({"file": name, "seconds": secs, "size": img.size})
    mark(f"drew {name} in {secs}s")
    torch.cuda.empty_cache()
    json.dump({"gpus": gpus, "dtype": str(dtype), "model": "FLUX.1 Kontext dev (Q6_K GGUF), 28 steps, guidance 2.5",
               "marks_seconds_from_start": T, "draws": draws}, open(os.path.join(out, "timings.json"), "w"), indent=1)
# Comparison: the studio scene once more with the image model in bfloat16 (slower on this card, but no overflow).
try:
    del pipe, tr; gc.collect(); torch.cuda.empty_cache()
    tr = FluxTransformer2DModel.from_single_file(gguf, quantization_config=GGUFQuantizationConfig(compute_dtype=torch.bfloat16),
                                                 torch_dtype=torch.bfloat16, config=cfg, subfolder="transformer").to("cuda:0")
    pipe = FluxKontextPipeline(scheduler=sched, text_encoder=None, tokenizer=None, text_encoder_2=None, tokenizer_2=None,
                               vae=None, transformer=tr)
    mark("reloaded image model in bfloat16")
    pe, ppe = emb["podcast-studio"]
    s = time.time(); H, W = 752, 1392
    lat = pipe(image=REF_LAT.to(torch.bfloat16), prompt_embeds=pe.to(torch.bfloat16), pooled_prompt_embeds=ppe.to(torch.bfloat16),
               height=H, width=W, num_inference_steps=28, guidance_scale=2.5, generator=torch.Generator("cpu").manual_seed(7),
               output_type="latent", _auto_resize=False).images
    print("bf16 output latents nan:", bool(torch.isnan(lat).any()), flush=True)
    lat = pipe._unpack_latents(lat, H, W, pipe.vae_scale_factor).to(enc_dev, torch.float32)
    lat = lat / vae.config.scaling_factor + vae.config.shift_factor
    with torch.no_grad():
        img = pipe.image_processor.postprocess(vae.decode(lat).sample, output_type="pil")[0]
    secs = round(time.time() - s, 1)
    img.save(os.path.join(out, "pair-podcast-studio-bf16.png"))
    draws.append({"file": "pair-podcast-studio-bf16.png", "seconds": secs})
    mark(f"drew pair-podcast-studio-bf16.png in {secs}s")
    json.dump({"gpus": gpus, "draws": draws, "marks_seconds_from_start": T}, open(os.path.join(out, "timings.json"), "w"), indent=1)
except Exception as e:
    print("bf16 comparison failed:", repr(e)[:500], flush=True)
print(json.dumps(T), flush=True)
