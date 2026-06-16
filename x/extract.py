import pypdf

def extract_pdf_text(pdf_path, txt_path):
    reader = pypdf.PdfReader(pdf_path)
    print(f"Total pages: {len(reader.pages)}")
    with open(txt_path, "w", encoding="utf-8") as f:
        for idx, page in enumerate(reader.pages):
            text = page.extract_text()
            f.write(f"--- PAGE {idx+1} ---\n")
            f.write(text)
            f.write("\n\n")
    print("Extraction complete.")

if __name__ == "__main__":
    extract_pdf_text("guide.pdf", "x/guide_text.txt")
