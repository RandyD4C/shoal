# Model assets

`depth.onnx` is the unmodified INT8 conversion of Depth Anything V2 Small from
[ONNX Community](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model_int8.onnx)
under the Apache License 2.0. The [original model](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf)
is by Lihe Yang, Bingyi Kang, Zilong Huang, Zhen Zhao, Xiaogang Xu, Jiashi Feng and Hengshuang Zhao.
See `APACHE-2.0.txt` for the license.

SHA-256 `01aa7a23de3f4a0ee1a2bb9997e6918104c85a9f95dea46d27b9b3fb0c6b9001`.

The browser runs the model via [ONNX Runtime Web](https://github.com/microsoft/onnxruntime/tree/v1.31.1/js/web).
The license and third-party notices for this version are included in this directory.

The real-time foreground mask uses the [landscape variant of MediaPipe Selfie Segmentation](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf) by Google. `segment.onnx` is the
[unmodified ONNX Community conversion](https://huggingface.co/onnx-community/mediapipe_selfie_segmentation_landscape/blob/2497d5bec26c626c7b3c4edc6e1fefc21b64f6c3/onnx/model.onnx),
under Apache License 2.0. SHA-256 `7a0adcfdb1715d3b0ff0f61486d8a181c33f4a208343a5abfccbc6540e872d24`.
