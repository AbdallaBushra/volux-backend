const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
// const admin = require('firebase-admin'); // يتطلب ملف serviceAccountKey.json

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Routes Placeholder
app.get('/', (req, res) => {
  res.send('Volux Backend API is running...');
});

// Certificate Route - توليد شهادة PDF
app.get('/api/certificates/generate', async (req, res) => {
  const {
    userName,
    volunteerName,
    organizationName,
    orgName,
    organization,
    teamName,
    team,
    organizerName,
    organizer,
    ownerName,
    opportunityOwnerName,
    providerName,
    provider,
    hostName,
    hostOrganizationName,
    opportunityName,
    opportunityTitle,
    completionDate,
    date,
    certificateId,
    certId,
  } = req.query;

  try {
    const doc = new PDFDocument({
      layout: 'landscape',
      size: 'A4',
      margin: 0,
    });

    const repairTextEncoding = (value) => {
      const text = String(value || '');
      if (/[\u0600-\u06ff]/.test(text) || !/[ØÙÛÜÃ]/.test(text)) return text;

      try {
        const repaired = Buffer.from(text, 'latin1').toString('utf8');
        return /[\u0600-\u06ff]/.test(repaired) ? repaired : text;
      } catch (error) {
        return text;
      }
    };

    const volunteer = repairTextEncoding(volunteerName || userName || 'Volunteer Name');

    // Resolve owner display name safely when owner can be an organization or a team.
    const normalizeOwnerName = (value) => {
      if (value === undefined || value === null) return '';
      if (typeof value === 'string') {
        const trimmed = repairTextEncoding(value).trim();
        if (!trimmed) return '';
        const invalidTokens = new Set([
          'undefined',
          'null',
          '[object object]',
          'n/a',
          'na',
          'unknown',
          'unknown organization',
          'organization name',
          'opportunity owner',
        ]);
        if (invalidTokens.has(trimmed.toLowerCase())) return '';
        if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
          try {
            const parsed = JSON.parse(trimmed);
            return normalizeOwnerName(parsed);
          } catch (error) {
            return trimmed;
          }
        }
        return trimmed;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          const candidate = normalizeOwnerName(item);
          if (candidate) return candidate;
        }
        return '';
      }
      if (typeof value === 'object') {
        const possibleKeys = ['name', 'teamName', 'organizationName', 'orgName', 'title', 'displayName'];
        for (const key of possibleKeys) {
          const candidate = normalizeOwnerName(value[key]);
          if (candidate) return candidate;
        }
        return '';
      }
      return String(value);
    };

    const ownerCandidates = [
      organizationName,
      orgName,
      organization,
      teamName,
      team,
      organizerName,
      organizer,
      ownerName,
      opportunityOwnerName,
      providerName,
      provider,
      hostName,
      hostOrganizationName,
    ];

    const organizationDisplay =
      ownerCandidates.map(normalizeOwnerName).find(Boolean) || 'Organization Name';
    const opportunity = repairTextEncoding(opportunityName || opportunityTitle || 'Opportunity Name');
    const completion = repairTextEncoding(completionDate || date || new Date().toLocaleDateString());
    const certificate = certificateId || certId || 'CERT-XXXX-XXXX';

    const arabicFontCandidates = [
      process.env.VOLUX_ARABIC_FONT,
      path.join(__dirname, 'assets', 'NotoNaskhArabic-Regular.ttf'),
      path.join('C:', 'Windows', 'Fonts', 'arial.ttf'),
      path.join('C:', 'Windows', 'Fonts', 'arabtype.ttf'),
      path.join('C:', 'Windows', 'Fonts', 'tahoma.ttf'),
    ].filter(Boolean);
    const arabicFontPath = arabicFontCandidates.find((candidate) => fs.existsSync(candidate));
    const hasArabicFont = Boolean(arabicFontPath);
    if (hasArabicFont) {
      doc.registerFont('VoluxArabic', arabicFontPath);
    }

    const hasArabic = (value) => /[\u0600-\u06ff]/.test(String(value || ''));
    const setPdfFont = (value, fallbackFont = 'Helvetica') => {
      if (hasArabicFont && hasArabic(value)) return doc.font('VoluxArabic');
      return doc.font(fallbackFont);
    };

    // إعداد الاستجابة كملف PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=certificate_${volunteer}.pdf`);

    doc.pipe(res);

    // Certificate layout
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 38;
    const accent = '#6b3f2b';
    const ink = '#2b1c16';
    const soft = '#f3eee7';
    const panel = '#ffffff';
    const muted = '#7c6f68';
    const line = '#dccfc3';

    doc.rect(0, 0, pageWidth, pageHeight).fill(soft);

    doc.roundedRect(20, 20, pageWidth - 40, pageHeight - 40, 14)
      .lineWidth(2)
      .stroke(accent);

    doc.roundedRect(30, 30, pageWidth - 60, pageHeight - 60, 18)
      .lineWidth(1)
      .stroke('#c9b8ab');

    doc.save();
    doc.roundedRect(42, 52, pageWidth - 84, pageHeight - 104, 16)
      .fill(panel);
    doc.restore();

    doc.rect(42, 52, pageWidth - 84, 56).fill('#f8f2eb');
    doc.moveTo(42, 108).lineTo(pageWidth - 42, 108).lineWidth(1).stroke(line);

    const logoCandidates = [
      path.join(__dirname, 'assets', 'volux-logo.png'),
      path.join(__dirname, 'assets', 'volux-logo.jpg'),
      path.join(__dirname, 'assets', 'volux-logo.jpeg'),
    ];
    const logoPath = logoCandidates.find((candidate) => fs.existsSync(candidate));
    if (logoPath) {
      doc.image(logoPath, margin + 8, 66, { width: 76 });
    }

    doc.font('Helvetica-Bold')
      .fillColor(ink)
      .fontSize(14)
      .text('VOLUX', margin + 92, 76);

    doc.font('Helvetica')
      .fillColor(muted)
      .fontSize(10)
      .text('WEB-BASED VOLUNTEERING PLATFORM', margin + 92, 94);

    doc.font('Helvetica-Bold')
      .fillColor(accent)
      .fontSize(11)
      .text('CERTIFICATE ID', pageWidth - margin - 210, 76, { width: 170, align: 'right' });

    doc.font('Helvetica')
      .fillColor(ink)
      .fontSize(13)
      .text(certificate, pageWidth - margin - 210, 92, { width: 170, align: 'right' });

    doc.font('Times-Bold')
      .fillColor(ink)
      .fontSize(42)
      .text('Certificate of Appreciation', margin, 138, { align: 'center' });

    doc.font('Helvetica')
      .fillColor(muted)
      .fontSize(15)
      .text('This is to certify that', margin, 194, { align: 'center' });

    setPdfFont(volunteer, 'Times-Bold')
      .fillColor(accent)
      .fontSize(40)
      .text(volunteer, margin, 221, { align: 'center' });

    doc.moveTo(pageWidth / 2 - 180, 274).lineTo(pageWidth / 2 + 180, 274).lineWidth(1).stroke('#cfbfb2');

    doc.font('Helvetica')
      .fillColor(ink)
      .fontSize(16)
      .text('has successfully completed the volunteering opportunity', margin, 255, { align: 'center' });

    setPdfFont(opportunity, 'Helvetica-Bold')
      .fillColor(ink)
      .fontSize(25)
      .text(opportunity, margin, 286, { align: 'center' });

    const detailsY = 360;
    const gap = 18;
    const detailWidth = (pageWidth - margin * 2 - gap * 2) / 3;
    const detailHeight = 70;

    const detailBoxes = [
      { label: 'Opportunity Owner', value: organizationDisplay },
      { label: 'Completion Date', value: completion },
      { label: 'Certificate ID', value: certificate },
    ];

    detailBoxes.forEach((item, index) => {
      const x = margin + index * (detailWidth + gap);
      doc.roundedRect(x, detailsY + 4, detailWidth, detailHeight, 10).fill('#fbf8f4');
      doc.roundedRect(x, detailsY, detailWidth, detailHeight, 10)
        .lineWidth(1)
        .stroke(line);
      doc.font('Helvetica-Bold')
        .fillColor(muted)
        .fontSize(10)
        .text(item.label.toUpperCase(), x + 14, detailsY + 14, { width: detailWidth - 28, align: 'center' });
      setPdfFont(item.value, 'Helvetica')
        .fillColor(ink)
        .fontSize(14)
        .text(item.value, x + 14, detailsY + 36, { width: detailWidth - 28, align: 'center' });
    });

    doc.moveTo(74, pageHeight - 88).lineTo(pageWidth - 74, pageHeight - 88).lineWidth(1).stroke(line);

    doc.font('Helvetica')
      .fillColor(muted)
      .fontSize(11)
      .text('Issued by Volux Platform', margin, pageHeight - 80, { align: 'center' });
    doc.end();
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).send('Error generating certificate');
  }
});

// Points & Badges Route - تحديث النقاط
app.post('/api/points/update', async (req, res) => {
  const { userId, pointsToAdd } = req.body;
  
  // هنا يتم كتابة منطق التحديث في Firestore باستخدام admin.firestore()
  // مثال:
  // await db.collection('Users').doc(userId).update({ points: admin.firestore.FieldValue.increment(pointsToAdd) });
  
  console.log(`Adding ${pointsToAdd} points to user ${userId}`);
  res.json({ success: true, message: `Added ${pointsToAdd} points successfully` });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});


