// ======================================
// IMAGE UPLOAD AND PREVIEW
// ======================================

const imageInput = document.getElementById("imageInput");
const fileMessage = document.getElementById("fileMessage");
const imagePreview = document.getElementById("imagePreview");
const uploadBtn = document.getElementById("uploadBtn");
const uploadMessage = document.getElementById("uploadMessage");

imageInput.addEventListener("change", function () {
    const files = imageInput.files;
    imagePreview.innerHTML = "";

    if (files.length > 0) {
        fileMessage.textContent = files.length + " image(s) selected";

        Array.from(files).forEach(function (file) {
            const imageURL = URL.createObjectURL(file);
            const img = document.createElement("img");

            img.src = imageURL;
            img.alt = file.name;
            img.style.width = "150px";
            img.style.height = "150px";
            img.style.objectFit = "contain";
            img.style.margin = "10px";
            img.style.borderRadius = "10px";

            imagePreview.appendChild(img);
        });

        uploadMessage.textContent = "";
    } else {
        fileMessage.textContent = "No images selected";
    }
});


// ======================================
// UPLOAD IMAGES TO SERVER
// ======================================

uploadBtn.addEventListener("click", async function () {
    const files = imageInput.files;

    if (files.length === 0) {
        uploadMessage.textContent = "Please select images first!";
        return;
    }

    const formData = new FormData();

    Array.from(files).forEach(function (file) {
        formData.append("images", file);
    });

    uploadBtn.disabled = true;
    uploadMessage.textContent = "Uploading images...";

    try {
        const response = await fetch("/upload", {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Upload failed");
        }

        uploadMessage.textContent =
            result.message + " Total: " + result.count;

        await loadDatasetStats();
        await loadImageClasses();

    } catch (error) {
        uploadMessage.textContent = "Upload failed: " + error.message;
    } finally {
        uploadBtn.disabled = false;
    }
});


// ======================================
// IMAGE AUGMENTATION
// ======================================

const augmentBtn = document.getElementById("augmentBtn");
const augmentMessage = document.getElementById("augmentMessage");

augmentBtn.addEventListener("click", async function () {
    augmentBtn.disabled = true;
    augmentMessage.textContent = "Augmenting images... Please wait.";

    try {
        const response = await fetch("/augment", {
            method: "POST"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Augmentation failed");
        }

        augmentMessage.textContent =
            result.message + " Generated: " + result.generated + " images.";

        const gallery = document.getElementById("augmentedGallery");
        gallery.innerHTML = "";

        result.files.forEach(function (filename) {

            // Create image card
            const card = document.createElement("div");

            card.style.display = "inline-flex";
            card.style.flexDirection = "column";
            card.style.alignItems = "center";
            card.style.margin = "12px";
            card.style.padding = "12px";
            card.style.border = "1px solid #ddd";
            card.style.borderRadius = "12px";
            card.style.background = "#ffffff";
            card.style.width = "170px";

            // Create image
            const img = document.createElement("img");

            img.src = "/augmented/" + encodeURIComponent(filename);
            img.alt = filename;
            img.style.width = "150px";
            img.style.height = "150px";
            img.style.objectFit = "contain";
            img.style.borderRadius = "10px";

            // Identify augmentation type using filename
            let label = "Augmented Image";

            if (filename.includes("_rotated")) {
                label = "90° Rotation";
            } else if (filename.includes("_flipped")) {
                label = "Horizontal Flip";
            } else if (filename.includes("_bright")) {
                label = "Brightness Enhancement";
            }

            // Create label
            const title = document.createElement("p");

            title.textContent = label;
            title.style.fontWeight = "bold";
            title.style.fontSize = "14px";
            title.style.textAlign = "center";
            title.style.marginTop = "10px";
            title.style.color = "#243b64";

            card.appendChild(img);
            card.appendChild(title);

            gallery.appendChild(card);
        });

        await loadDatasetStats();

    } catch (error) {
        augmentMessage.textContent = "Augmentation failed: " + error.message;
    } finally {
        augmentBtn.disabled = false;
    }
});


// ======================================
// BEFORE AND AFTER IMAGE COMPARISON
// ======================================

const compareBtn = document.getElementById("compareBtn");
const comparisonMessage = document.getElementById("comparisonMessage");
const comparisonGallery = document.getElementById("comparisonGallery");

compareBtn.addEventListener("click", async function () {
    compareBtn.disabled = true;
    comparisonMessage.textContent = "Loading image comparisons...";
    comparisonGallery.innerHTML = "";

    try {
        const response = await fetch("/comparisons");
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Could not load comparisons");
        }

        if (result.comparisons.length === 0) {
            comparisonMessage.textContent =
                "No comparisons available. Upload images and run augmentation first.";
            return;
        }

        comparisonMessage.textContent =
            result.comparisons.length + " original image(s) found.";

        result.comparisons.forEach(function (item) {
            const card = document.createElement("div");

            card.style.display = "flex";
            card.style.flexDirection = "column";
            card.style.gap = "12px";
            card.style.padding = "18px";
            card.style.margin = "18px 0";
            card.style.border = "1px solid #ddd";
            card.style.borderRadius = "12px";

            const heading = document.createElement("h3");
            heading.textContent = "Original: " + item.original;
            card.appendChild(heading);

            const imagesRow = document.createElement("div");

            imagesRow.style.display = "grid";
            imagesRow.style.gridTemplateColumns =
                "repeat(auto-fit, minmax(150px, 1fr))";
            imagesRow.style.gap = "15px";

            const imageItems = [
                {
                    label: "Original Image",
                    url: "/uploads/" + encodeURIComponent(item.original)
                },
                {
                    label: "90° Rotation",
                    url: item.rotated
                        ? "/augmented/" + encodeURIComponent(item.rotated)
                        : null
                },
                {
                    label: "Horizontal Flip",
                    url: item.flipped
                        ? "/augmented/" + encodeURIComponent(item.flipped)
                        : null
                },
                {
                    label: "Brightness Enhancement",
                    url: item.bright
                        ? "/augmented/" + encodeURIComponent(item.bright)
                        : null
                }
            ];

            imageItems.forEach(function (entry) {
                const imageBox = document.createElement("div");

                const label = document.createElement("p");
                label.textContent = entry.label;
                label.style.fontWeight = "bold";
                imageBox.appendChild(label);

                if (entry.url) {
                    const img = document.createElement("img");
                    img.src = entry.url;
                    img.alt = entry.label;
                    img.style.width = "100%";
                    img.style.height = "170px";
                    img.style.objectFit = "contain";
                    img.style.border = "1px solid #ddd";
                    img.style.borderRadius = "8px";

                    imageBox.appendChild(img);
                } else {
                    const missing = document.createElement("p");
                    missing.textContent = "Not generated yet";
                    imageBox.appendChild(missing);
                }

                imagesRow.appendChild(imageBox);
            });

            card.appendChild(imagesRow);
            comparisonGallery.appendChild(card);
        });

    } catch (error) {
        comparisonMessage.textContent = "Comparison failed: " + error.message;
    } finally {
        compareBtn.disabled = false;
    }
});


// ======================================
// VISUAL ANALYTICS CHARTS
// ======================================

let classChart = null;
let imageChart = null;

function updateCharts(result) {
    const chartMessage = document.getElementById("chartMessage");

    if (typeof Chart === "undefined") {
        chartMessage.textContent =
            "Charts could not load. Check your internet connection.";
        return;
    }

    const classes = result.classes || {};
    const classLabels = [];
    const classValues = [];

    Object.entries(classes).forEach(function ([name, count]) {
        if (count > 0) {
            classLabels.push(name);
            classValues.push(count);
        }
    });

    const classCanvas = document.getElementById("classChart");
    const imageCanvas = document.getElementById("imageChart");

    if (!classCanvas || !imageCanvas) {
        chartMessage.textContent = "Chart areas not found in the dashboard.";
        return;
    }

    if (classChart) classChart.destroy();
    if (imageChart) imageChart.destroy();

    classChart = new Chart(classCanvas, {
        type: "doughnut",
        data: {
            labels: classLabels.length ? classLabels : ["No class data"],
            datasets: [{
                label: "Number of Images",
                data: classValues.length ? classValues : [0]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });

    imageChart = new Chart(imageCanvas, {
        type: "bar",
        data: {
            labels: ["Original Images", "Augmented Images"],
            datasets: [{
                label: "Image Count",
                data: [result.original, result.augmented]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });

    chartMessage.textContent = "Charts updated using your dataset.";
}


// ======================================
// DATASET STATISTICS AND RESULTS
// ======================================

async function loadDatasetStats() {
    try {
        const response = await fetch("/stats");

        if (!response.ok) {
            throw new Error("Could not load dataset statistics");
        }

        const result = await response.json();

        document.getElementById("totalImages").textContent = result.original;
        document.getElementById("augmentedImages").textContent = result.augmented;
        document.getElementById("datasetStatus").textContent =
            result.total > 0 ? "Active" : "Empty";

        const classes = result.classes || {};

        const recognizedClasses = Object.entries(classes).filter(
            ([name, count]) => name !== "Unknown" && count > 0
        );

        document.getElementById("totalClasses").textContent =
            recognizedClasses.length;

        const classList = document.getElementById("classList");
        classList.innerHTML = "";

        Object.entries(classes).forEach(function ([name, count]) {
            if (count > 0) {
                const item = document.createElement("p");
                item.textContent = name + ": " + count + " image(s)";
                classList.appendChild(item);
            }
        });

        if (classList.innerHTML === "") {
            classList.textContent = "No image categories assigned yet.";
        }

        document.getElementById("resultOriginal").textContent = result.original;
        document.getElementById("resultAugmented").textContent = result.augmented;
        document.getElementById("resultTotal").textContent = result.total;
        document.getElementById("resultClasses").textContent =
            recognizedClasses.length;

        updateCharts(result);

    } catch (error) {
        console.error("Statistics loading failed:", error);
    }
}


// ======================================
// MANUAL IMAGE CLASS ASSIGNMENT
// ======================================

async function loadImageClasses() {
    const classList = document.getElementById("classList");

    if (!classList) {
        console.error("Class Analysis area (#classList) was not found.");
        return;
    }

    let assignmentPanel = document.getElementById("imageClassAssignments");

    if (!assignmentPanel) {
        assignmentPanel = document.createElement("div");
        assignmentPanel.id = "imageClassAssignments";
        assignmentPanel.style.marginTop = "20px";
        assignmentPanel.style.padding = "15px";
        assignmentPanel.style.border = "1px solid #ddd";
        assignmentPanel.style.borderRadius = "12px";
        assignmentPanel.style.background = "#fff";
        classList.insertAdjacentElement("afterend", assignmentPanel);
    }

    assignmentPanel.innerHTML = "<h3>Assign Image Categories to Uploaded Images</h3>";

    try {
        const response = await fetch("/image-classes");
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Could not load uploaded images");
        }

        if (!result.images || result.images.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.textContent = "Upload images to assign their image categories.";
            assignmentPanel.appendChild(emptyMessage);
            return;
        }

        const helpText = document.createElement("p");
        helpText.textContent =
            "Choose the correct image category after checking each uploaded image. Categories are assigned manually.";
        helpText.style.fontSize = "13px";
        helpText.style.color = "#555";
        assignmentPanel.appendChild(helpText);

        result.images.forEach(function (item) {
            const row = document.createElement("div");
            row.style.display = "flex";
            row.style.alignItems = "center";
            row.style.flexWrap = "wrap";
            row.style.gap = "12px";
            row.style.padding = "12px 0";
            row.style.borderBottom = "1px solid #eee";

            const img = document.createElement("img");
            img.src = "/uploads/" + encodeURIComponent(item.filename);
            img.alt = "Uploaded image";
            img.style.width = "85px";
            img.style.height = "85px";
            img.style.objectFit = "contain";
            img.style.border = "1px solid #ddd";
            img.style.borderRadius = "8px";

            const details = document.createElement("div");
            details.style.flex = "1";
            details.style.minWidth = "180px";

            const filename = document.createElement("p");
            filename.textContent = item.filename;
            filename.style.fontSize = "12px";
            filename.style.wordBreak = "break-all";
            filename.style.margin = "0 0 8px 0";

            const select = document.createElement("select");
            select.style.padding = "8px";
            select.style.borderRadius = "6px";
            select.style.maxWidth = "100%";

            (result.available_classes || []).forEach(function (className) {
                const option = document.createElement("option");
                option.value = className;
                option.textContent = className;
                if (className === item.class_name) {
                    option.selected = true;
                }
                select.appendChild(option);
            });

            const status = document.createElement("span");
            status.textContent = " Current: " + item.class_name;
            status.style.fontSize = "12px";
            status.style.marginLeft = "8px";

            select.addEventListener("change", async function () {
                select.disabled = true;
                status.textContent = " Saving...";

                try {
                    const saveResponse = await fetch("/set-class", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            filename: item.filename,
                            class_name: select.value
                        })
                    });

                    const saveResult = await saveResponse.json();

                    if (!saveResponse.ok) {
                        throw new Error(saveResult.message || "Could not save class");
                    }

                    status.textContent = " Saved: " + select.value;
                    await loadDatasetStats();

                } catch (error) {
                    status.textContent = " Error: " + error.message;
                    select.value = item.class_name;
                } finally {
                    select.disabled = false;
                }
            });

            details.appendChild(filename);
            details.appendChild(select);
            details.appendChild(status);

            row.appendChild(img);
            row.appendChild(details);
            assignmentPanel.appendChild(row);
        });

    } catch (error) {
        const errorMessage = document.createElement("p");
        errorMessage.textContent = "Could not load class assignment options: " + error.message;
        errorMessage.style.color = "red";
        assignmentPanel.appendChild(errorMessage);
    }
}


// ======================================
// DOWNLOAD AUGMENTED DATASET
// ======================================

const downloadBtn = document.getElementById("downloadBtn");
const downloadMessage = document.getElementById("downloadMessage");

downloadBtn.addEventListener("click", async function () {
    downloadBtn.disabled = true;
    downloadMessage.textContent = "Preparing your ZIP file...";

    try {
        const response = await fetch("/download-augmented");

        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.message || "Download failed");
        }

        const blob = await response.blob();
        const downloadURL = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = downloadURL;
        link.download = "Image_Augmentation_Dataset.zip";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(downloadURL);

        downloadMessage.textContent = "Dataset downloaded successfully!";

    } catch (error) {
        downloadMessage.textContent = "Download failed: " + error.message;
    } finally {
        downloadBtn.disabled = false;
    }
});


// ======================================
// LOAD STATISTICS AND IMAGE CLASS OPTIONS WHEN DASHBOARD OPENS
// ======================================

loadDatasetStats();
loadImageClasses();