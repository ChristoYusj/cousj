-- The column widths of every docs PDF table that is too wide for one line (tools/docs/pdf.ts).
-- pandoc takes them from the length of the dashes under the header, which Prettier sets to the longest
-- cell, so a short column next to a long one squeezes its words onto several lines. Here each column
-- first gets the width of its longest word, then the rest of the line is shared by how much text each
-- column still holds.

local LINE = 90 -- characters on a line of the PDF's text width (A4, 2.5 cm margins, 10 pt)
local WIDE = 1.5 -- room for a word's capitals and code, wider than the average character
local MAX_SHARE = 0.4 -- no column starts wider than this, whatever its longest word

local function length(text)
  return utf8.len(text) or #text
end

function Table(tbl)
  local columns = #tbl.colspecs
  local longest, word = {}, {}
  for i = 1, columns do
    longest[i], word[i] = 1, 1
  end
  local function measure(row)
    for i, cell in ipairs(row.cells) do
      if i <= columns then
        local text = pandoc.utils.stringify(cell.contents)
        longest[i] = math.max(longest[i], length(text))
        for w in text:gmatch('%S+') do
          word[i] = math.max(word[i], length(w))
        end
      end
    end
  end
  for _, row in ipairs(tbl.head.rows) do
    measure(row)
  end
  for _, body in ipairs(tbl.bodies) do
    for _, row in ipairs(body.body) do
      measure(row)
    end
  end

  local total = 0
  for i = 1, columns do
    total = total + longest[i]
  end
  if total <= LINE then
    return nil -- it fits on a line: pandoc's natural widths are right
  end

  local widths, used, rest = {}, 0, 0
  for i = 1, columns do
    widths[i] = math.min(word[i] * WIDE / LINE, MAX_SHARE)
    used = used + widths[i]
    rest = rest + math.max(longest[i] / LINE - widths[i], 0)
  end
  local spare = math.max(1 - used, 0)
  for i = 1, columns do
    local need = math.max(longest[i] / LINE - widths[i], 0)
    widths[i] = widths[i] + (rest > 0 and spare * need / rest or 0)
  end
  local sum = 0
  for i = 1, columns do
    sum = sum + widths[i]
  end
  for i = 1, columns do
    tbl.colspecs[i] = { tbl.colspecs[i][1], widths[i] / sum }
  end
  return tbl
end
