import os

from flask import Flask, render_template, url_for

app = Flask(__name__)

# Static files are referenced with a version tag (their modification time), so browsers can cache them
# for a year and still fetch the new copy as soon as a deploy changes a file.
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 60 * 60 * 24 * 365


@app.context_processor
def asset_urls():
    def asset(filename):
        mtime = int(os.path.getmtime(os.path.join(app.static_folder, filename)))
        return url_for("static", filename=filename, v=mtime)

    return {"asset": asset}


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/healthz")
def healthz():
    return {"status": "ok"}


if __name__ == "__main__":
    app.run(debug=True)
