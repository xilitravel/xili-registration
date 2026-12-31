囍莉旅遊 v36｜Homepage frame and decoration fix

Replace these two files in the GitHub repository, preserving the same paths:
1) index.html
2) home-gallery-assets/decor-sakura-ribbon-tag.png

This patch removes legacy pseudo-element borders and decorative layers that were duplicating the supplied six frame assets. It also trims transparent padding from the ribbon PNG and renders the ribbon using its natural aspect ratio. Ticket and postmark decorations use the supplied transparent assets without old CSS text/border overlays.

Do not delete any frame-*-aperture-mask.png or frame image assets. No Apps Script or admin files are changed.
