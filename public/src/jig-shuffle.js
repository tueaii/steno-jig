// Durstenfeld shuffle from Steno Jig's type-jig.js. MIT license in LICENSES/.
export function shuffle(a) {
    for (var i=a.length-1; i>=1; i--) {
        var j = Math.floor(Math.random() * (i+1));
        var a_i=a[i]; a[i]=a[j];  a[j]=a_i;
    }
    return a;
}
