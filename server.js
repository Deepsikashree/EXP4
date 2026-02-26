const http = require("http");
const fs = require("fs");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");
const multer = require("multer");
const querystring = require("querystring");

// MongoDB setup
const mongoURL = "mongodb://127.0.0.1:27017";
const dbName = "project_dashboard";
let db, projectsCollection;

MongoClient.connect(mongoURL)
  .then((client) => {
    db = client.db(dbName);
    projectsCollection = db.collection("projects");
    console.log("✅ Connected to MongoDB");
  })
  .catch(console.error);

// Uploads folder
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Multer setup
const upload = multer({ dest: uploadsDir });

// ---- Helper function to serve static files ----
function serveStatic(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end("File Not Found");
    }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

// ------------ CREATE HTTP SERVER ------------
const server = http.createServer((req, res) => {

  // ✅ Serve index.html
  if (req.url === "/" && req.method === "GET") {
    return serveStatic(res, path.join(__dirname, "index.html"), "text/html");
  }

  // ✅ Serve CSS
  if (req.url === "/style.css" && req.method === "GET") {
    return serveStatic(res, path.join(__dirname, "style.css"), "text/css");
  }

  // ✅ Serve uploaded images
  if (req.url.startsWith("/uploads/")) {
    const file = path.join(__dirname, req.url);
    const ext = path.extname(file).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : "application/octet-stream";

    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("Image Missing");
      }
      res.writeHead(200, { "Content-Type": contentType });
      res.end(data);
    });
    return;
  }

  // ✅ Fetch all projects
  if (req.url === "/projects" && req.method === "GET") {
    projectsCollection
      .find()
      .sort({ _id: -1 })
      .toArray()
      .then((projects) => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(projects));
      });
    return;
  }

  // ✅ Add new project (WORKING)
  if (req.url === "/add-project" && req.method === "POST") {
    upload.single("projectImage")(req, res, async (err) => {
      if (err) {
        console.error(err);
        res.end("File Upload Error");
        return;
      }

      const newProject = {
        title: req.body.title,
        description: req.body.description,
        deadline: req.body.deadline,
        image: req.file ? `/uploads/${req.file.filename}` : "",
        createdAt: new Date().toLocaleString(),
      };

      await projectsCollection.insertOne(newProject);
      res.writeHead(302, { Location: "/" });
      res.end();
    });

    return;
  }

  // ✅ Delete project
  if (req.url.startsWith("/delete-project") && req.method === "GET") {
    const id = req.url.split("=")[1];

    projectsCollection
      .deleteOne({ _id: new ObjectId(id) })
      .then(() => {
        res.writeHead(302, { Location: "/" });
        res.end();
      });

    return;
  }

  // Default 404
  res.writeHead(404);
  res.end("Not Found");
});

// Start server
server.listen(3000, () => {
  console.log("🚀 Server running at http://localhost:3000");
});
