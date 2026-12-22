const paths={
 monsters:'M4 10 2 3l7 5 3-2 3 2 7-5-2 7v5l-5 6H9l-5-6zM8 12l2 2m6-2-2 2m-4 7v-3h4v3',
 elite:'M3 9l9-7 9 7-3 10-6 3-6-3zM7 10l5 2 5-2M12 12v5',
 boss:'M3 6l5 5 4-8 4 8 5-5-3 12H6zM6 21h12',
 scissors:'M8 8l13 13M8 16 21 3M9 6a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M9 18a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
 potions:'M9 3h6m-5 0v6l-6 9q-1 3 3 3h10q4 0 3-3l-6-9V3M7 14h10',
 pick:'M8 5h12v16H8zM5 18 2 4l12-2 M14 9l3 4-3 4-3-4z',
 deck:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 cards:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 relics:'M2 9l5-6h10l5 6-10 13zM2 9h20M12 22 8 9l4-6 4 6z',
 settings:'M4 3v18M12 3v18M20 3v18M1 8h6m2 8h6m2-10h6',
 upload:'M12 17V3m-5 5 5-5 5 5M3 15v5h18v-5',
 scan:'M2 7V3h5m10 0h5v4M2 17v4h5m10 0h5v-4M1 12h22M8 9V6h8v3m0 6v3H8v-3',
 reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
 camp:'M12 2c3 8-6 8-4 12-2 0-3-3-3-4-5 17 21 15 14 0-1 3-2 4-3 4 2-5-2-10-4-12ZM9 21q-1-3 3-6 4 3 3 6',
 plus:'M12 5v14M5 12h14', heart:'M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5z',
 fool:'M3 7Q7 2 12 4Q17 2 21 7L19 16L12 22L5 16ZM7 11L10 13M17 11L14 13M3 7L1 15M21 7L23 15M9 4L12 9L15 4',
 ironclad:'M4 10 2 3l6 3 4-3 4 3 6-3-2 7-2 8-4 3 1-8 4-2-7 1-7-1 4 2 1 8-4-3zM9 6l3 3 3-3',
 silent:'M2 2q1 6 6 5l4-3 4 3q5 1 6-5 1 6-4 8l-1 5-3 1-2 6-2-6-3-1-1-5Q1 8 2 2ZM8 10l2 2m6-2-2 2',
 defect:'M2 7l10-5 10 5v10l-10 5-10-5zM2 7l5 3m10 0 5-3M12 17v5M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM12 11v2',
 regent:'M2 6l5 5 5-8 5 8 5-5-3 11H5zM6 20h12M12 11v2',
 necrobinder:'M12 2 6 6 3 16l5 4-2-8 6-5 6 5-2 8 5-4-3-10zM8 13l2 1m6-1-2 1m-4 4 2 4 2-4',
 sword:'m3 21 6-6m-4-3 7 7M8 14 17 3l4-1-1 5-10 9',
 shield:'m12 2 9 4q0 13-9 16Q3 19 3 6zM12 6v12',
 star:'m12 1 2 8 8 3-8 2-2 9-2-9-8-2 8-3z'
}
export function icon(name){
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
}
