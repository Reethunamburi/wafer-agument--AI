# WaferAugment AI – Semiconductor Defect Augmentation

## Project Overview
WaferAugment AI is a web-based application developed using Python and Flask. It helps generate augmented semiconductor wafer defect images using image processing techniques.

## Technologies Used
- Python
- Flask
- HTML
- CSS
- JavaScript
- OpenCV
- Pillow
- Chart.js

## Features
- Upload multiple wafer defect images.
- Preview uploaded images.
- Generate augmented images using rotation, flipping and brightness adjustment.
- View original and augmented image comparisons.
- Analyze defect class distribution.
- Visualize dataset statistics using charts.
- Download the augmented dataset as a ZIP file.

## Project Structure
```text
WaferAugment-AI/
├── app.py
├── requirements.txt
├── templates/
├── static/
├── dataset/
├── uploads/
└── README.md
```

## How to Run

1. Clone or download the repository.
2. Open the project folder in VS Code.
3. Create and activate a virtual environment.
4. Install dependencies:

```bash
pip install -r requirements.txt
```

5. Run the application:

```bash
python app.py
```

6. Open the browser and visit:

`http://127.0.0.1:5000`

## Project Outcome
The application generates augmented wafer images, displays image comparisons, and provides visual dataset statistics through an interactive dashboard.

## Note
Defect class analysis is currently based on image filenames. The project does not use a trained defect classification model.
s