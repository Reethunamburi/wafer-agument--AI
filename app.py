
from flask import Flask, render_template, request, jsonify, send_from_directory, send_file
from werkzeug.utils import secure_filename
from PIL import Image, ImageEnhance
import os
import uuid
import io
import zipfile
import hashlib
import json

app = Flask(__name__)

UPLOAD_FOLDER = "uploads"
OUTPUT_FOLDER = os.path.join("dataset", "augmented")
CLASS_FILE = os.path.join(UPLOAD_FOLDER, "image_classes.json")

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}

# IMAGE CATEGORIES
CLASS_NAMES = [
    "Toys",
    "Cats",
    "Dogs",
    "Birds",
    "Wild Animals",
    "Domestic Animals",
    "Cars",
    "Bikes",
    "Buses",
    "Trucks",
    "Other Vehicles",
    "Nature",
    "Unknown"
]

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER


def is_image(filename):
    return filename.lower().endswith((".png", ".jpg", ".jpeg"))


def load_classes():
    if os.path.exists(CLASS_FILE):
        try:
            with open(CLASS_FILE, "r") as file:
                return json.load(file)
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def save_classes(classes):
    with open(CLASS_FILE, "w") as file:
        json.dump(classes, file, indent=4)


# HOME PAGE
@app.route("/")
def home():
    return render_template("index.html")


# IMAGE UPLOAD
@app.route("/upload", methods=["POST"])
def upload_images():

    files = request.files.getlist("images")
    saved_images = []
    skipped_images = []

    existing_hashes = set()

    for existing in os.listdir(UPLOAD_FOLDER):
        if is_image(existing):
            try:
                with open(os.path.join(UPLOAD_FOLDER, existing), "rb") as f:
                    existing_hashes.add(hashlib.sha256(f.read()).hexdigest())
            except OSError:
                pass

    classes = load_classes()

    for file in files:

        if not file or not file.filename or "." not in file.filename:
            continue

        extension = file.filename.rsplit(".", 1)[1].lower()

        if extension not in ALLOWED_EXTENSIONS:
            continue

        file_data = file.read()
        image_hash = hashlib.sha256(file_data).hexdigest()

        if image_hash in existing_hashes:
            skipped_images.append(file.filename)
            continue

        filename = secure_filename(file.filename)
        unique_name = str(uuid.uuid4()) + "_" + filename

        with open(os.path.join(UPLOAD_FOLDER, unique_name), "wb") as f:
            f.write(file_data)

        saved_images.append(unique_name)
        existing_hashes.add(image_hash)

        # New images initially have Unknown category
        classes[unique_name] = "Unknown"

    save_classes(classes)

    return jsonify({
        "message": "Upload completed!",
        "count": len(saved_images),
        "files": saved_images,
        "duplicates_skipped": skipped_images
    })


# ASSIGN CATEGORY TO AN IMAGE
@app.route("/set-class", methods=["POST"])
def set_image_class():

    data = request.get_json(silent=True) or {}

    filename = os.path.basename(data.get("filename", ""))
    class_name = data.get("class_name", "")

    if not filename or not class_name:
        return jsonify({"message": "Image name and category are required"}), 400

    if class_name not in CLASS_NAMES:
        return jsonify({"message": "Invalid category name"}), 400

    image_path = os.path.join(UPLOAD_FOLDER, filename)

    if not os.path.isfile(image_path) or not is_image(filename):
        return jsonify({"message": "Uploaded image not found"}), 404

    classes = load_classes()
    classes[filename] = class_name
    save_classes(classes)

    return jsonify({
        "message": "Image category updated successfully!",
        "filename": filename,
        "class_name": class_name
    })


# GET IMAGE CATEGORY DETAILS
@app.route("/image-classes")
def get_image_classes():

    classes = load_classes()
    images = []

    for filename in os.listdir(UPLOAD_FOLDER):
        if is_image(filename):
            images.append({
                "filename": filename,
                "class_name": classes.get(filename, "Unknown")
            })

    return jsonify({
        "images": images,
        "available_classes": CLASS_NAMES
    })


# IMAGE AUGMENTATION
@app.route("/augment", methods=["POST"])
def augment_images():

    count = 0
    generated_files = []

    for filename in os.listdir(UPLOAD_FOLDER):

        if not is_image(filename):
            continue

        image_path = os.path.join(UPLOAD_FOLDER, filename)

        try:
            image = Image.open(image_path).convert("RGB")
            base_name = os.path.splitext(filename)[0]

            operations = [
                ("_rotated.png", image.rotate(90)),
                ("_flipped.png",
                 image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)),
                ("_bright.png",
                 ImageEnhance.Brightness(image).enhance(1.3))
            ]

            for suffix, result in operations:

                output_name = base_name + suffix
                output_path = os.path.join(OUTPUT_FOLDER, output_name)

                if not os.path.exists(output_path):
                    result.save(output_path)
                    generated_files.append(output_name)
                    count += 1

        except Exception as e:
            print("Error processing", filename, ":", e)

    return jsonify({
        "message": "Image augmentation completed!",
        "generated": count,
        "files": generated_files
    })


# DELETE ONE UPLOADED IMAGE
@app.route("/delete-upload/<path:filename>", methods=["DELETE"])
def delete_uploaded_image(filename):

    safe_name = os.path.basename(filename)
    file_path = os.path.join(UPLOAD_FOLDER, safe_name)

    if not os.path.isfile(file_path) or not is_image(safe_name):
        return jsonify({"message": "Image not found"}), 404

    os.remove(file_path)

    # Delete its assigned category
    classes = load_classes()
    classes.pop(safe_name, None)
    save_classes(classes)

    base_name = os.path.splitext(safe_name)[0]

    for suffix in ["_rotated.png", "_flipped.png", "_bright.png"]:
        output_path = os.path.join(OUTPUT_FOLDER, base_name + suffix)

        if os.path.isfile(output_path):
            os.remove(output_path)

    return jsonify({"message": "Selected image and its outputs deleted"})


# CLEAR AUGMENTED RESULTS ONLY
@app.route("/clear-results", methods=["POST"])
def clear_results():

    deleted = 0

    for filename in os.listdir(OUTPUT_FOLDER):
        file_path = os.path.join(OUTPUT_FOLDER, filename)

        if os.path.isfile(file_path) and is_image(filename):
            os.remove(file_path)
            deleted += 1

    return jsonify({
        "message": "Augmentation results cleared successfully!",
        "deleted": deleted
    })


# RESET UPLOADS AND RESULTS
@app.route("/reset", methods=["POST"])
def reset_project():

    deleted_uploads = 0
    deleted_outputs = 0

    for folder, counter in [
        (UPLOAD_FOLDER, "upload"),
        (OUTPUT_FOLDER, "output")
    ]:

        for filename in os.listdir(folder):
            file_path = os.path.join(folder, filename)

            if os.path.isfile(file_path) and is_image(filename):
                os.remove(file_path)

                if counter == "upload":
                    deleted_uploads += 1
                else:
                    deleted_outputs += 1

    # Clear saved image categories
    save_classes({})

    return jsonify({
        "message": "Project session reset successfully!",
        "deleted_uploads": deleted_uploads,
        "deleted_outputs": deleted_outputs
    })


# DATASET STATISTICS AND IMAGE CATEGORY ANALYSIS
@app.route("/stats")
def dataset_stats():

    class_counts = {name: 0 for name in CLASS_NAMES}

    classes = load_classes()
    original_count = 0

    for filename in os.listdir(UPLOAD_FOLDER):

        if not is_image(filename):
            continue

        original_count += 1

        assigned_class = classes.get(filename, "Unknown")

        if assigned_class not in CLASS_NAMES:
            assigned_class = "Unknown"

        class_counts[assigned_class] += 1

    augmented_count = sum(
        1 for f in os.listdir(OUTPUT_FOLDER) if is_image(f)
    )

    return jsonify({
        "original": original_count,
        "augmented": augmented_count,
        "total": original_count + augmented_count,
        "classes": class_counts
    })


# DISPLAY ORIGINAL UPLOADED IMAGES
@app.route("/uploads/<path:filename>")
def get_uploaded_image(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


# DISPLAY AUGMENTED IMAGES
@app.route("/augmented/<path:filename>")
def get_augmented_image(filename):
    return send_from_directory(OUTPUT_FOLDER, filename)


# BEFORE AND AFTER IMAGE COMPARISON
@app.route("/comparisons")
def get_comparisons():

    comparisons = []

    for filename in os.listdir(UPLOAD_FOLDER):

        if not is_image(filename):
            continue

        base_name = os.path.splitext(filename)[0]

        rotated_name = base_name + "_rotated.png"
        flipped_name = base_name + "_flipped.png"
        bright_name = base_name + "_bright.png"

        comparisons.append({
            "original": filename,
            "rotated": rotated_name if os.path.exists(
                os.path.join(OUTPUT_FOLDER, rotated_name)
            ) else None,
            "flipped": flipped_name if os.path.exists(
                os.path.join(OUTPUT_FOLDER, flipped_name)
            ) else None,
            "bright": bright_name if os.path.exists(
                os.path.join(OUTPUT_FOLDER, bright_name)
            ) else None
        })

    return jsonify({"comparisons": comparisons})


# DOWNLOAD AUGMENTED DATASET AS ZIP
@app.route("/download-augmented")
def download_augmented():

    files = [
        f for f in os.listdir(OUTPUT_FOLDER)
        if is_image(f)
    ]

    if not files:
        return jsonify({
            "message": "No augmented images available. Run augmentation first."
        }), 404

    zip_buffer = io.BytesIO()

    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:

        for filename in files:
            file_path = os.path.join(OUTPUT_FOLDER, filename)
            zip_file.write(file_path, arcname=filename)

    zip_buffer.seek(0)

    return send_file(
        zip_buffer,
        mimetype="application/zip",
        as_attachment=True,
        download_name="WaferAugment_AI_Dataset.zip"
    )


if __name__ == "__main__":
    app.run(debug=True)
