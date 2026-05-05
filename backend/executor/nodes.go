package executor

import (
	"etl-pipeline/models"
	"fmt"
	"math/rand"
	"strconv"
	"strings"
	"time"
)

func init() {
	rand.Seed(time.Now().UnixNano())
}

type NodeExecutor interface {
	Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error)
}

func GetExecutor(nodeType models.NodeType) NodeExecutor {
	switch nodeType {
	case models.NodeTypeReadCSV:
		return &ReadCSVExecutor{}
	case models.NodeTypeFilter:
		return &FilterExecutor{}
	case models.NodeTypeAggregate:
		return &AggregateExecutor{}
	case models.NodeTypeTransform:
		return &TransformExecutor{}
	case models.NodeTypeSaveDB:
		return &SaveDBExecutor{}
	default:
		return nil
	}
}

type ReadCSVExecutor struct{}

func (e *ReadCSVExecutor) Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error) {
	sampleData := generateSampleData()
	
	limit := 10
	if val, ok := node.Data["limit"]; ok {
		if limitVal, ok := val.(float64); ok {
			limit = int(limitVal)
		}
	}
	
	if limit > len(sampleData) {
		limit = len(sampleData)
	}
	
	return sampleData[:limit], nil
}

type FilterExecutor struct{}

func (e *FilterExecutor) Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error) {
	if len(inputs) == 0 {
		return nil, fmt.Errorf("filter node requires input data")
	}
	
	field, _ := node.Data["field"].(string)
	operator, _ := node.Data["operator"].(string)
	value := node.Data["value"]
	
	if field == "" {
		return inputs, nil
	}
	
	var result []models.DataRow
	for _, row := range inputs {
		if matchCondition(row, field, operator, value) {
			result = append(result, row)
		}
	}
	
	limit := 10
	if limit > len(result) {
		limit = len(result)
	}
	
	return result[:limit], nil
}

type AggregateExecutor struct{}

func (e *AggregateExecutor) Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error) {
	if len(inputs) == 0 {
		return nil, fmt.Errorf("aggregate node requires input data")
	}
	
	groupBy, _ := node.Data["groupBy"].(string)
	aggField, _ := node.Data["aggField"].(string)
	aggFunc, _ := node.Data["aggFunc"].(string)
	
	if aggFunc == "" {
		aggFunc = "count"
	}
	
	aggregations := make(map[string]*Aggregation)
	
	for _, row := range inputs {
		groupKey := "total"
		if groupBy != "" {
			if val, ok := row[groupBy]; ok {
				groupKey = fmt.Sprintf("%v", val)
			}
		}
		
		if _, exists := aggregations[groupKey]; !exists {
			aggregations[groupKey] = &Aggregation{Count: 0, Sum: 0, Values: []float64{}}
		}
		
		agg := aggregations[groupKey]
		agg.Count++
		
		if aggField != "" {
			if val, ok := row[aggField]; ok {
				if numVal, ok := toFloat64(val); ok {
					agg.Sum += numVal
					agg.Values = append(agg.Values, numVal)
				}
			}
		}
	}
	
	var result []models.DataRow
	for key, agg := range aggregations {
		row := models.DataRow{}
		if groupBy != "" {
			row[groupBy] = key
		}
		
		switch aggFunc {
		case "count":
			row["count"] = agg.Count
		case "sum":
			row["sum"] = agg.Sum
		case "avg":
			if agg.Count > 0 {
				row["avg"] = agg.Sum / float64(agg.Count)
			} else {
				row["avg"] = 0
			}
		case "min":
			row["min"] = agg.Min()
		case "max":
			row["max"] = agg.Max()
		}
		
		result = append(result, row)
	}
	
	limit := 10
	if limit > len(result) {
		limit = len(result)
	}
	
	return result[:limit], nil
}

type TransformExecutor struct{}

func (e *TransformExecutor) Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error) {
	if len(inputs) == 0 {
		return nil, fmt.Errorf("transform node requires input data")
	}
	
	transformType, _ := node.Data["transformType"].(string)
	sourceField, _ := node.Data["sourceField"].(string)
	targetField, _ := node.Data["targetField"].(string)
	
	if targetField == "" {
		targetField = sourceField + "_transformed"
	}
	
	var result []models.DataRow
	for _, row := range inputs {
		newRow := models.DataRow{}
		for k, v := range row {
			newRow[k] = v
		}
		
		if sourceField != "" {
			if val, ok := row[sourceField]; ok {
				switch transformType {
				case "uppercase":
					newRow[targetField] = strings.ToUpper(fmt.Sprintf("%v", val))
				case "lowercase":
					newRow[targetField] = strings.ToLower(fmt.Sprintf("%v", val))
				case "trim":
					newRow[targetField] = strings.TrimSpace(fmt.Sprintf("%v", val))
				case "toString":
					newRow[targetField] = fmt.Sprintf("%v", val)
				case "toNumber":
					if numVal, ok := toFloat64(val); ok {
						newRow[targetField] = numVal
					}
				default:
					newRow[targetField] = val
				}
			}
		}
		
		result = append(result, newRow)
	}
	
	limit := 10
	if limit > len(result) {
		limit = len(result)
	}
	
	return result[:limit], nil
}

type SaveDBExecutor struct{}

func (e *SaveDBExecutor) Execute(node *models.Node, inputs []models.DataRow) ([]models.DataRow, error) {
	if len(inputs) == 0 {
		return nil, fmt.Errorf("save_db node requires input data")
	}
	
	tableName, _ := node.Data["tableName"].(string)
	if tableName == "" {
		tableName = "etl_output"
	}
	
	result := []models.DataRow{
		{
			"status":     "success",
			"table":      tableName,
			"rows_saved": len(inputs),
			"message":    fmt.Sprintf("Successfully saved %d rows to table '%s'", len(inputs), tableName),
		},
	}
	
	return result, nil
}

type Aggregation struct {
	Count  int
	Sum    float64
	Values []float64
}

func (a *Aggregation) Min() float64 {
	if len(a.Values) == 0 {
		return 0
	}
	min := a.Values[0]
	for _, v := range a.Values {
		if v < min {
			min = v
		}
	}
	return min
}

func (a *Aggregation) Max() float64 {
	if len(a.Values) == 0 {
		return 0
	}
	max := a.Values[0]
	for _, v := range a.Values {
		if v > max {
			max = v
		}
	}
	return max
}

func toFloat64(val interface{}) (float64, bool) {
	switch v := val.(type) {
	case float64:
		return v, true
	case int:
		return float64(v), true
	case int64:
		return float64(v), true
	case string:
		if f, err := strconv.ParseFloat(v, 64); err == nil {
			return f, true
		}
		return 0, false
	default:
		return 0, false
	}
}

func matchCondition(row models.DataRow, field string, operator string, value interface{}) bool {
	rowVal, exists := row[field]
	if !exists {
		return false
	}
	
	rowFloat, rowIsNum := toFloat64(rowVal)
	valFloat, valIsNum := toFloat64(value)
	
	rowStr := fmt.Sprintf("%v", rowVal)
	valStr := fmt.Sprintf("%v", value)
	
	switch operator {
	case "equals", "==":
		return rowStr == valStr
	case "not_equals", "!=":
		return rowStr != valStr
	case "greater_than", ">":
		if rowIsNum && valIsNum {
			return rowFloat > valFloat
		}
		return false
	case "greater_or_equal", ">=":
		if rowIsNum && valIsNum {
			return rowFloat >= valFloat
		}
		return false
	case "less_than", "<":
		if rowIsNum && valIsNum {
			return rowFloat < valFloat
		}
		return false
	case "less_or_equal", "<=":
		if rowIsNum && valIsNum {
			return rowFloat <= valFloat
		}
		return false
	case "contains":
		return strings.Contains(rowStr, valStr)
	case "starts_with":
		return strings.HasPrefix(rowStr, valStr)
	case "ends_with":
		return strings.HasSuffix(rowStr, valStr)
	default:
		return true
	}
}

func generateSampleData() []models.DataRow {
	products := []string{"Laptop", "Phone", "Tablet", "Monitor", "Keyboard", "Mouse", "Headphones"}
	categories := []string{"Electronics", "Computers", "Accessories", "Audio"}
	regions := []string{"North", "South", "East", "West", "Central"}
	
	var data []models.DataRow
	
	for i := 1; i <= 20; i++ {
		product := products[rand.Intn(len(products))]
		category := categories[rand.Intn(len(categories))]
		region := regions[rand.Intn(len(regions))]
		quantity := rand.Intn(100) + 1
		price := float64(rand.Intn(1000) + 50)
		
		data = append(data, models.DataRow{
			"id":         i,
			"product":    product,
			"category":   category,
			"region":     region,
			"quantity":   quantity,
			"unit_price": price,
			"total":      float64(quantity) * price,
		})
	}
	
	return data
}
