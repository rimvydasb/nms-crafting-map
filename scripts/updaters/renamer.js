const path = require("path");
const fs = require("fs");
const { mkdir } = require("./utils.js");

exports.main = function main() {
  const dir = fs.readdirSync(path.join(__dirname, "temps"), { withFileTypes: true });

  dir.forEach((file) => {
    if (file.name.match(/^[A-Z].*\.png$/)) {
      const newName = file.name.toLowerCase().replaceAll(" ", "_");
      // console.log(file.name, newName);

      const oldPath = path.join(__dirname, "temps", file.name);
      const newPath = path.join(__dirname, "temps", "out", newName);
      mkdir(newPath);

      fs.copyFileSync(oldPath, newPath);
    }
  });

  const dataFile = path.join(__dirname, "temps", "data.json");
  fs.renameSync(path.join(__dirname, "new_data.json"), dataFile);

  const data = JSON.parse(fs.readFileSync(dataFile));
  data.nodes.forEach((n) => {
    const destImage = path.join(__dirname, "../../_site/assets", n.image);
    if (!fs.existsSync(destImage)) {
      try {
        fs.copyFileSync(path.join(__dirname, "temps", "out", n.image), destImage);
      } catch (e) {
        console.error("error cpyt", n.name);
      }
    }
  });
};
