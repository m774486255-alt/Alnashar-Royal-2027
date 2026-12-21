// Image filenames follow the original catalog. PDF numbering must be verified separately.
function poemLinks(track, files) {
  const image = 'pages/' + (track.n + 6) + '.jpg';
  const page = track.pdfPage;
  return {
    image: files.has(image) ? image : null,
    pdf: files.has('diwan.pdf') && Number.isSafeInteger(page) && page > 0
      ? 'diwan.pdf#page=' + page : null
  };
}
