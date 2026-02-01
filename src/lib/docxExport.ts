import { 
  Document, 
  Packer, 
  Paragraph, 
  Table, 
  TableCell, 
  TableRow, 
  TextRun, 
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  WidthType,
  TableOfContents,
  ShadingType
} from "docx";

// Format number with commas
const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("en-US").format(amount);
};

// Format date
const formatDate = (date: number | string): string => {
  const d = typeof date === "number" ? new Date(date) : new Date(date);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
};

export interface CashBookEntry {
  date: number;
  description: string;
  amount: number;
  type: "contribution" | "loan_issued" | "loan_repaid" | "withdrawal";
  balance?: number;
}

export interface CashBookData {
  entries: CashBookEntry[];
  totalContributions: number;
  totalLoans: number;
  totalRepayments: number;
  finalBalance: number;
  dateRange: {
    start: string;
    end: string;
  };
}

export async function exportCashBookToWord(data: CashBookData): Promise<void> {
  const { entries, totalContributions, totalLoans, totalRepayments, finalBalance, dateRange } = data;

  const children: any[] = [
    // Title
    new Paragraph({
      text: "CASH BOOK REPORT",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 }
    }),

    // Date Range
    new Paragraph({
      text: `Period: ${formatDate(dateRange.start)} to ${formatDate(dateRange.end)}`,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 }
    }),

    new Paragraph({
      text: "",
      spacing: { after: 400 }
    }),

    // Summary Section
    new Paragraph({
      text: "Summary",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 200, after: 200 }
    }),

    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              shading: { fill: "E8E8E8" },
              children: [new Paragraph({ text: "Description", bold: true })],
              width: { size: 60, type: WidthType.PERCENTAGE }
            }),
            new TableCell({
              shading: { fill: "E8E8E8" },
              children: [new Paragraph({ text: "Amount (MWK)", bold: true, alignment: AlignmentType.RIGHT })],
              width: { size: 40, type: WidthType.PERCENTAGE }
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Total Contributions" })] }),
            new TableCell({ 
              children: [new Paragraph({ text: formatCurrency(totalContributions), alignment: AlignmentType.RIGHT })],
              shading: { fill: "E8F5E9" }
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Total Loan Issues" })] }),
            new TableCell({ 
              children: [new Paragraph({ text: formatCurrency(totalLoans), alignment: AlignmentType.RIGHT })],
              shading: { fill: "FFEBEE" }
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Total Loan Repayments" })] }),
            new TableCell({ 
              children: [new Paragraph({ text: formatCurrency(totalRepayments), alignment: AlignmentType.RIGHT })],
              shading: { fill: "E3F2FD" }
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: "Closing Balance", bold: true })] }),
            new TableCell({ 
              children: [new Paragraph({ text: formatCurrency(finalBalance), bold: true, alignment: AlignmentType.RIGHT })],
              shading: { fill: "FFF8E1" }
            }),
          ],
        }),
      ],
    }),

    new Paragraph({
      text: "",
      spacing: { after: 400 }
    }),

    // Cash Book Entries Table
    new Paragraph({
      text: "Transaction Details",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 200, after: 200 }
    }),

    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: [15, 35, 20, 15, 15],
      rows: [
        // Header Row
        new TableRow({
          children: [
            new TableCell({
              shading: { fill: "4F46E5" },
              children: [new Paragraph({ text: "Date", bold: true, color: "FFFFFF", alignment: AlignmentType.CENTER })],
            }),
            new TableCell({
              shading: { fill: "4F46E5" },
              children: [new Paragraph({ text: "Particulars", bold: true, color: "FFFFFF" })],
            }),
            new TableCell({
              shading: { fill: "4F46E5" },
              children: [new Paragraph({ text: "Type", bold: true, color: "FFFFFF", alignment: AlignmentType.CENTER })],
            }),
            new TableCell({
              shading: { fill: "4F46E5" },
              children: [new Paragraph({ text: "Amount", bold: true, color: "FFFFFF", alignment: AlignmentType.RIGHT })],
            }),
            new TableCell({
              shading: { fill: "4F46E5" },
              children: [new Paragraph({ text: "Balance", bold: true, color: "FFFFFF", alignment: AlignmentType.RIGHT })],
            }),
          ],
        }),
        // Data Rows
        ...entries.map((entry, index) => {
          const bgColor = index % 2 === 0 ? "FFFFFF" : "F5F5F5";
          const typeColors: Record<string, string> = {
            contribution: "10B981",
            loan_issued: "EF4444",
            loan_repaid: "3B82F6",
            withdrawal: "F59E0B"
          };
          
          return new TableRow({
            children: [
              new TableCell({
                shading: { fill: bgColor },
                children: [new Paragraph({ text: formatDate(entry.date), alignment: AlignmentType.CENTER })],
              }),
              new TableCell({
                shading: { fill: bgColor },
                children: [new Paragraph({ text: entry.description })],
              }),
              new TableCell({
                shading: { fill: bgColor },
                children: [new Paragraph({ 
                  text: entry.type.replace(/_/g, " ").toUpperCase(),
                  alignment: AlignmentType.CENTER,
                  color: typeColors[entry.type] || "000000"
                })],
              }),
              new TableCell({
                shading: { fill: bgColor },
                children: [new Paragraph({ text: formatCurrency(entry.amount), alignment: AlignmentType.RIGHT })],
              }),
              new TableCell({
                shading: { fill: bgColor },
                children: [new Paragraph({ 
                  text: entry.balance !== undefined ? formatCurrency(entry.balance) : "-",
                  alignment: AlignmentType.RIGHT 
                })],
              }),
            ],
          });
        }),
      ],
    }),

    new Paragraph({
      text: "",
      spacing: { before: 400, after: 200 }
    }),

    // Footer
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "Generated on ",
          size: 20,
          color: "666666"
        }),
        new TextRun({
          text: new Date().toLocaleString(),
          bold: true,
          size: 20,
          color: "4F46E5"
        })
      ]
    }),

    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "Partnership Savings Management System",
          size: 18,
          color: "999999"
        })
      ]
    }),
  ];

  const doc = new Document({
    sections: [{
      properties: {},
      children: children
    }],
    creator: "Partnership Savings System",
    title: "Cash Book Report",
    description: "Cash Book Report generated by Partnership Savings Management System",
  });

  // Generate and download
  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `CashBook_${dateRange.start.replace(/\//g, "-")}_to_${dateRange.end.replace(/\//g, "-")}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

// Export member list to Word
export interface MemberData {
  fullName: string;
  username: string;
  phone?: string;
  email?: string;
  role: string;
  isActive: boolean;
  totalContributed: number;
  joinedAt: number;
}

export async function exportMembersToWord(members: MemberData[]): Promise<void> {
  const children: any[] = [
    new Paragraph({
      text: "MEMBERS REPORT",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 }
    }),

    new Paragraph({
      text: `Generated: ${new Date().toLocaleString()}`,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 }
    }),

    new Paragraph({
      text: `Total Members: ${members.length}`,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 }
    }),

    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "#", bold: true, color: "FFFFFF" })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Name", bold: true, color: "FFFFFF" })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Username", bold: true, color: "FFFFFF" })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Role", bold: true, color: "FFFFFF", alignment: AlignmentType.CENTER })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Status", bold: true, color: "FFFFFF", alignment: AlignmentType.CENTER })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Contributed", bold: true, color: "FFFFFF", alignment: AlignmentType.RIGHT })] }),
            new TableCell({ shading: { fill: "4F46E5" }, children: [new Paragraph({ text: "Joined", bold: true, color: "FFFFFF", alignment: AlignmentType.CENTER })] }),
          ],
        }),
        ...members.map((member, index) => {
          const bgColor = index % 2 === 0 ? "FFFFFF" : "F5F5F5";
          return new TableRow({
            children: [
              new TableCell({ shading: { fill: bgColor }, children: [new Paragraph({ text: String(index + 1) })] }),
              new TableCell({ shading: { fill: bgColor }, children: [new Paragraph({ text: member.fullName })] }),
              new TableCell({ shading: { fill: bgColor }, children: [new Paragraph({ text: `@${member.username}` })] }),
              new TableCell({ 
                shading: { fill: bgColor }, 
                children: [new Paragraph({ text: member.role === "sudoAccountant" ? "Admin" : "Member", alignment: AlignmentType.CENTER })]
              }),
              new TableCell({ 
                shading: { fill: member.isActive ? "E8F5E9" : "FFEBEE" },
                children: [new Paragraph({ text: member.isActive ? "Active" : "Inactive", alignment: AlignmentType.CENTER })]
              }),
              new TableCell({ 
                shading: { fill: bgColor }, 
                children: [new Paragraph({ text: formatCurrency(member.totalContributed), alignment: AlignmentType.RIGHT })]
              }),
              new TableCell({ 
                shading: { fill: bgColor }, 
                children: [new Paragraph({ text: formatDate(member.joinedAt), alignment: AlignmentType.CENTER })]
              }),
            ],
          });
        }),
      ],
    }),
  ];

  const doc = new Document({
    sections: [{
      properties: {},
      children: children
    }],
    creator: "Partnership Savings System",
    title: "Members Report",
    description: "Members list report generated by Partnership Savings Management System",
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Members_Report_${new Date().toISOString().split("T")[0]}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

