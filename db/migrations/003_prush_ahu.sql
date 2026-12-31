-- "Prush ahu" means beech embers and is not the old name of the restaurant.
update content set sq = replace(sq, 'Gacë ahu', 'Prush ahu') where sq like '%Gacë ahu%';
