import PdfViewerApp from "@/components/desktop/apps/PdfViewerApp";

const PDF_PATH = "/aryan/aryan_resume.pdf";

export default function ResumeApp() {
  return (
    <PdfViewerApp
      src={PDF_PATH}
      title="Aryan Batra — Resume"
      downloadHref={PDF_PATH}
      downloadName="Aryan_Batra_Resume.pdf"
    />
  );
}
