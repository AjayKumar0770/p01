from fpdf import FPDF
import os

class SimplePDF(FPDF):
    def __init__(self, title_text, header_text):
        super().__init__()
        self.title_text = title_text
        self.header_text = header_text

    def header(self):
        if self.page_no() > 1:
            self.set_font("helvetica", "B", 8)
            self.set_text_color(120, 120, 120)
            self.cell(0, 8, self.header_text, align="R", new_x="LMARGIN", new_y="NEXT")
            self.line(10, 18, 200, 18)
            self.ln(3)

    def footer(self):
        self.set_y(-15)
        self.set_font("helvetica", "I", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 10, f"Page {self.page_no()}", align="C")

def build_pdf_from_txt(txt_path, pdf_path, title_text, header_text):
    pdf = SimplePDF(title_text, header_text)
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    
    with open(txt_path, "r", encoding="utf-8") as f:
        lines = [line.strip().replace("₹", "Rs. ") for line in f.readlines()]
    
    # 1. Print cover page
    pdf.ln(20)
    pdf.set_font("helvetica", "B", 20)
    pdf.set_text_color(217, 119, 6) # Amber-600
    pdf.cell(0, 12, lines[0], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.set_font("helvetica", "B", 16)
    pdf.set_text_color(75, 85, 99) # Zinc-600
    pdf.cell(0, 10, lines[1], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.set_font("helvetica", "I", 11)
    pdf.set_text_color(107, 114, 128)
    pdf.cell(0, 10, lines[2], align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(15)
    
    # Divider
    pdf.line(40, pdf.get_y(), 170, pdf.get_y())
    pdf.ln(20)
    
    # Meta Block
    pdf.set_font("helvetica", "B", 10)
    pdf.set_text_color(107, 114, 128)
    pdf.cell(0, 6, lines[3], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.set_font("helvetica", "B", 12)
    pdf.set_text_color(31, 41, 55) # Gray-800
    pdf.cell(0, 7, lines[4], align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(5)
    
    pdf.set_font("helvetica", "B", 10)
    pdf.set_text_color(107, 114, 128)
    pdf.cell(0, 6, lines[5], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.set_font("helvetica", "B", 11)
    pdf.set_text_color(31, 41, 55)
    pdf.cell(0, 7, lines[6], align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(5)
    
    pdf.set_font("helvetica", "B", 10)
    pdf.set_text_color(107, 114, 128)
    pdf.cell(0, 6, lines[7], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.set_font("helvetica", "B", 11)
    pdf.set_text_color(31, 41, 55)
    pdf.cell(0, 7, lines[8], align="C", new_x="LMARGIN", new_y="NEXT")
    
    pdf.add_page()
    
    # 2. Print body copy
    pdf.set_font("helvetica", size=10)
    pdf.set_text_color(31, 41, 55)
    
    body_lines = lines[9:]
    in_checklist = False
    
    for line in body_lines:
        if not line:
            pdf.ln(3)
            continue
            
        # Check for Figure lines to embed screenshots
        is_figure = False
        fig_img = None
        fig_w = 180
        fig_h = 100
        fig_x = 15
        
        if line.startswith("Figure 6.1:"):
            is_figure = True
            fig_img = "docs/screenshots/dashboard.png"
            fig_w = 180
            fig_h = 180 * 1080 / 1921 # 101.2
            fig_x = 15
        elif line.startswith("Figure 4.1:"):
            is_figure = True
            fig_img = "docs/screenshots/app-dashboard-upper.png"
            fig_w = 180
            fig_h = 180 * 926 / 1921 # 86.8
            fig_x = 15
        elif line.startswith("Figure 4.2:"):
            is_figure = True
            fig_img = "docs/screenshots/chart-in-view.png"
            fig_w = 180
            fig_h = 180 * 926 / 1921 # 86.8
            fig_x = 15
        elif line.startswith("Figure 2.1:"):
            is_figure = True
            fig_img = "docs/screenshots/coverage-summary.png"
            fig_w = 180
            fig_h = 180 * 926 / 1920 # 86.8
            fig_x = 15
        elif line.startswith("Figure 5.1:"):
            is_figure = True
            fig_img = "docs/screenshots/lighthouse-before.png"
            fig_w = 100
            fig_h = 100 * 419 / 611 # 68.6
            fig_x = 55
        elif line.startswith("Figure 5.2:"):
            is_figure = True
            fig_img = "docs/screenshots/lighthouse-after.png"
            fig_w = 140
            fig_h = 140 * 248 / 813 # 42.7
            fig_x = 35

        if is_figure:
            needed_space = fig_h + 20
            if pdf.get_y() + needed_space > 270:
                pdf.add_page()
            
            pdf.ln(2)
            pdf.set_font("helvetica", "B", 10)
            pdf.set_text_color(75, 85, 99) # zinc-600
            pdf.multi_cell(0, 5, line, new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)
            
            if fig_img and os.path.exists(fig_img):
                pdf.image(fig_img, x=fig_x, y=pdf.get_y(), w=fig_w)
                pdf.set_y(pdf.get_y() + fig_h + 8)
            else:
                pdf.set_font("helvetica", "I", 10)
                pdf.set_text_color(220, 38, 38) # red
                pdf.cell(0, 5, f"[Screenshot image not found at {fig_img}]", new_x="LMARGIN", new_y="NEXT")
                pdf.ln(2)
                
            pdf.set_font("helvetica", size=10)
            pdf.set_text_color(31, 41, 55)
            continue
            
        # Check for Section Headings
        if line.startswith(("1. ", "2. ", "3. ", "4. ", "5. ", "6. ", "7. ", "8. ")):
            pdf.ln(5)
            pdf.set_font("helvetica", "B", 13)
            pdf.set_text_color(180, 83, 9) # Amber-700
            pdf.cell(0, 10, line, new_x="LMARGIN", new_y="NEXT")
            pdf.set_text_color(31, 41, 55)
            pdf.set_font("helvetica", size=10)
            pdf.ln(2)
            
        # Check for Day subheadings in daily progress
        elif line.startswith("Day "):
            pdf.ln(3)
            pdf.set_font("helvetica", "B", 11)
            pdf.set_text_color(29, 78, 216) # Blue-700
            pdf.cell(0, 8, line, new_x="LMARGIN", new_y="NEXT")
            pdf.set_text_color(31, 41, 55)
            pdf.set_font("helvetica", size=10)
            pdf.ln(1)
            
        # Bullet list items
        elif line.startswith(" -") or line.startswith(" *") or line.startswith("- "):
            clean_text = line.lstrip(" -*")
            pdf.set_x(15)
            pdf.cell(5, 5, "-") # Hyphen bullet
            pdf.multi_cell(0, 5, clean_text, new_x="LMARGIN", new_y="NEXT")
            
        # Checklist boxes [x] or [ ]
        elif line.startswith("[x]") or line.startswith("[ ]"):
            pdf.set_x(12)
            pdf.set_font("helvetica", "B", 10)
            pdf.set_text_color(217, 119, 6) # Amber-600
            box = "[X] " if "x" in line[:4] else "[   ] "
            pdf.cell(8, 5, box)
            pdf.set_font("helvetica", size=10)
            pdf.set_text_color(31, 41, 55)
            pdf.multi_cell(0, 5, line[4:], new_x="LMARGIN", new_y="NEXT")
            
        # Performance metric rows or tabular lines (separated by space or tabs)
        elif "LCP " in line or "FID " in line or "CLS " in line or "TTFB " in line or "Filter " in line or "Grid " in line or "Chart " in line:
            pdf.set_font("courier", size=9)
            pdf.set_text_color(17, 24, 39)
            pdf.multi_cell(0, 4.5, line, new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("helvetica", size=10)
            pdf.set_text_color(31, 41, 55)
            
        # Regular paragraph copy
        else:
            pdf.multi_cell(0, 5, line, new_x="LMARGIN", new_y="NEXT")
            
    pdf.output(pdf_path)
    print(f"Successfully compiled {pdf_path}")

def main():
    # Compile COMPLETE_SUBMISSION_REPORT.pdf
    build_pdf_from_txt(
        "x/submission_report_text.txt",
        "COMPLETE_SUBMISSION_REPORT.pdf",
        "Aegis Real-Time Stock Screener - Complete Submission Report",
        "AEGIS STOCK SCREENER - COMPLETE SUBMISSION REPORT"
    )
    
    # Compile DAILY_PROGRESS_AND_TESTS.pdf
    build_pdf_from_txt(
        "x/daily_progress_text.txt",
        "DAILY_PROGRESS_AND_TESTS.pdf",
        "Aegis Real-Time Stock Screener - Daily Progress & Testing Report",
        "AEGIS STOCK SCREENER - DAILY PROGRESS & TESTING REPORT"
    )
    
    # Compile x/493559A_Front End Developer_Real_Time_Stock_Screener.pdf
    # This matches COMPLETE_SUBMISSION_REPORT.pdf but is saved in the x/ directory as well.
    build_pdf_from_txt(
        "x/submission_report_text.txt",
        "x/493559A_Front End Developer_Real_Time_Stock_Screener.pdf",
        "Aegis Real-Time Stock Screener - Complete Submission Report",
        "AEGIS STOCK SCREENER - COMPLETE SUBMISSION REPORT"
    )

if __name__ == "__main__":
    main()
