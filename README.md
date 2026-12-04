# PashuAI — AI-Powered Cattle Breed Recognition

PashuAI is a machine learning-based web application that identifies cattle breeds from photographs using deep learning.

## Supported Breeds

- Gir
- Sahiwal
- Kankrej
- Holstein Friesian
- Jersey

## Features

- Real-time browser-based inference
- Single and multiple photograph prediction
- English, Hindi and Marathi language support
- Calibrated confidence scores
- Duplicate photograph detection
- Uncertainty and prediction agreement reporting
- IndexedDB model caching
- Responsive mobile-friendly interface
- On-device photograph processing

## Model Information

| Parameter | Details |
|---|---|
| Architecture | MobileNetV3Large |
| Version | V2 Stage 2 |
| Original model test accuracy | 85.39% |
| Input size | 224 × 224 × 3 |
| Deployment format | TensorFlow.js GraphModel |
| Precision | FP32 |
| Model size | 12.103 MB |

## Technologies

HTML, CSS, JavaScript, TensorFlow, Keras, TensorFlow.js, Chart.js and IndexedDB.

## Dataset Attribution

1. Indian Bovine Breeds, Version 5 — lukex9442, Kaggle.
https://www.kaggle.com/datasets/lukex9442/indian-bovine-breeds

2. Shahariyar Rupom, Md. Tajuddin, Md. Moshiur Rahman, Md Nahidul Islam Tito and Tanvir Anzum (2025). A comprehensive image dataset of Bangladeshi cow breed identification. Mendeley Data, Version 1. Licensed under CC BY 4.0.
https://doi.org/10.17632/yd84s35d73.1

Selected dataset images were cleaned, filtered, resized and used for model training.

## Privacy

Photographs are processed locally inside the user's browser and are not uploaded to an inference server.

## Limitations

PashuAI is an educational AI project. Predictions are based on visual characteristics and are not proof of genetic ancestry or breed purity. Unsupported breeds may receive incorrect predictions with high confidence.

## Deployment

Hosted using GitHub Pages, without a Python backend or paid inference service.